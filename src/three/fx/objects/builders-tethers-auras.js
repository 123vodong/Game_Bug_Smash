// Bespoke sculpted pooled 3D live FX builders: Tethers, Links, Timeboxes, Echoes,
// Persistent Zone holo-emblem plinths, Reload timing rings, Charge momentum cones,
// and Suppress lockdown cages.
// Strict pooling (<= 2 draw calls per live effect, zero per-frame allocations).
// Scale: sim px * S (0.01), sim y -> scene z.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

const fin = Number.isFinite;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const TAU = Math.PI * 2;

const ZONE_VARIANTS = new Set(['cleaner', 'hr', 'mod', 'ledger']);

/**
 * Resolve champion identifier from string, entity object, or fx message.
 */
function resolveChampId(ownerChamp, m) {
  if (typeof ownerChamp === 'string' && ownerChamp) return ownerChamp;
  if (ownerChamp && typeof ownerChamp === 'object' && ownerChamp.champ) return String(ownerChamp.champ);
  if (m && typeof m.champ === 'string' && m.champ) return m.champ;
  return '';
}

/**
 * Merge an array of positioned/rotated/scaled primitive BufferGeometries with baked vertex colors
 * into a single non-indexed BufferGeometry (init-time only). Shared scratch templates are read
 * directly without cloning or premature disposal; one-off parts are disposed after merging.
 */
function mergeColoredGeos(THREE, parts) {
  const m4 = new THREE.Matrix4();
  const n3 = new THREE.Matrix3();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const v = new THREE.Vector3();
  const col = new THREE.Color();

  const prepped = [];
  let totalVerts = 0;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    let src;
    let disposeSrc = false;
    if (part.shared && !part.geo.index && part.geo.getAttribute('normal')) {
      src = part.geo;
    } else {
      src = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
      if (!src.getAttribute('normal')) src.computeVertexNormals();
      disposeSrc = true;
      if (!part.shared && part.dispose !== false) part.geo.dispose();
    }
    const posAttr = src.getAttribute('position');
    const normAttr = src.getAttribute('normal');
    totalVerts += posAttr.count;
    prepped.push({ src, disposeSrc, posAttr, normAttr, part });
  }

  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (let i = 0; i < prepped.length; i++) {
    const { src, disposeSrc, posAttr, normAttr, part } = prepped[i];
    const pp = part.pos || [0, 0, 0];
    const rr = part.rot || [0, 0, 0];
    const ss = part.scale || [1, 1, 1];
    p.set(pp[0], pp[1], pp[2]);
    e.set(rr[0], rr[1], rr[2], 'XYZ');
    q.setFromEuler(e);
    s.set(ss[0], ss[1], ss[2]);
    m4.compose(p, q, s);
    n3.getNormalMatrix(m4);
    col.set(part.color !== undefined ? part.color : 0xffffff);

    for (let j = 0; j < posAttr.count; j++) {
      const k = (offset + j) * 3;
      v.fromBufferAttribute(posAttr, j).applyMatrix4(m4);
      posOut[k] = v.x;
      posOut[k + 1] = v.y;
      posOut[k + 2] = v.z;

      v.fromBufferAttribute(normAttr, j).applyMatrix3(n3).normalize();
      normOut[k] = v.x;
      normOut[k + 1] = v.y;
      normOut[k + 2] = v.z;

      colOut[k] = col.r;
      colOut[k + 1] = col.g;
      colOut[k + 2] = col.b;
    }
    offset += posAttr.count;
    if (disposeSrc) src.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(posOut, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normOut, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colOut, 3));
  return merged;
}

/**
 * Append a ribbon strip sampled along u in [0, 1] into flat vertex/normal/color arrays.
 * pointFn(u, outPos, outHalfWidth, outColor) populates each cross-section sample.
 */
function appendRibbonStrip(posArr, normArr, colArr, segs, pointFn) {
  const p0 = [0, 0, 0], w0 = [0, 0, 0], c0 = [1, 1, 1];
  const p1 = [0, 0, 0], w1 = [0, 0, 0], c1 = [1, 1, 1];

  const pushTri = (ax, ay, az, ac, bx, by, bz, bc, cx, cy, cz, cc) => {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;

    posArr.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    normArr.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    colArr.push(ac[0], ac[1], ac[2], bc[0], bc[1], bc[2], cc[0], cc[1], cc[2]);
  };

  for (let i = 0; i < segs; i++) {
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    pointFn(u0, p0, w0, c0);
    pointFn(u1, p1, w1, c1);

    const a0x = p0[0] - w0[0], a0y = p0[1] - w0[1], a0z = p0[2] - w0[2];
    const b0x = p0[0] + w0[0], b0y = p0[1] + w0[1], b0z = p0[2] + w0[2];
    const a1x = p1[0] - w1[0], a1y = p1[1] - w1[1], a1z = p1[2] - w1[2];
    const b1x = p1[0] + w1[0], b1y = p1[1] + w1[1], b1z = p1[2] + w1[2];

    const ca = [c0[0], c0[1], c0[2]];
    const cb = [c1[0], c1[1], c1[2]];
    pushTri(a0x, a0y, a0z, ca, b0x, b0y, b0z, ca, b1x, b1y, b1z, cb);
    pushTri(a0x, a0y, a0z, ca, b1x, b1y, b1z, cb, a1x, a1y, a1z, cb);
  }
}

/**
 * Convert raw ribbon arrays into a BufferGeometry.
 */
function finalizeRibbonGeo(THREE, posArr, normArr, colArr) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
  return geo;
}

/**
 * Build a unit-length (x in [0, 1]) arched 3D helix/ribbon beam geometry.
 */
function buildTetherBeamGeo(THREE, style) {
  const pos = [], norm = [], col = [];
  const cA = new THREE.Color();
  const cB = new THREE.Color();
  const cMix = new THREE.Color();
  const segs = 18;

  if (style === 'ops') {
    // Ops W (Hotfix Tether): emerald-gold YAML healing dual helix + soft emerald core.
    const archH = 0.22;
    cA.set(0x2ecc71);
    cB.set(0xffd23f);

    // Core crossed ribbon
    appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
      const env = Math.sin(u * Math.PI);
      p[0] = u; p[1] = env * archH; p[2] = 0;
      const hw = 0.032 * (0.35 + 0.65 * env);
      w[0] = 0; w[1] = 0; w[2] = hw;
      cMix.copy(cA).lerp(cB, 0.25 + 0.2 * env);
      c[0] = cMix.r; c[1] = cMix.g; c[2] = cMix.b;
    });
    // Strand 1: emerald helix
    appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
      const env = Math.sin(u * Math.PI);
      const ang = u * Math.PI * 4;
      const rad = 0.095 * env;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      p[0] = u; p[1] = env * archH + sa * rad; p[2] = ca * rad;
      const hw = 0.038 * (0.35 + 0.65 * env);
      w[0] = 0; w[1] = -ca * hw; w[2] = sa * hw;
      c[0] = cA.r * 1.1; c[1] = Math.min(1, cA.g * 1.15); c[2] = cA.b * 1.1;
    });
    // Strand 2: warm gold counter-helix
    appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
      const env = Math.sin(u * Math.PI);
      const ang = u * Math.PI * 4 + Math.PI;
      const rad = 0.095 * env;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      p[0] = u; p[1] = env * archH + sa * rad; p[2] = ca * rad;
      const hw = 0.034 * (0.35 + 0.65 * env);
      w[0] = 0; w[1] = -ca * hw; w[2] = sa * hw;
      c[0] = cB.r; c[1] = cB.g; c[2] = cB.b;
    });
  } else if (style === 'ticket') {
    // Ticket W (Knowledge Base Tether): crisp cyan-white arched support data-bus ribbon + twin side rails.
    const archH = 0.24;
    cA.set(0x48dbfb);
    cB.set(0xf2fcff);

    // Wide crisp white-cyan center deck
    appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
      const env = Math.sin(u * Math.PI);
      p[0] = u; p[1] = env * archH; p[2] = 0;
      const hw = 0.088 * (0.4 + 0.6 * env);
      w[0] = 0; w[1] = 0; w[2] = hw;
      cMix.copy(cA).lerp(cB, 0.55 + 0.35 * env);
      c[0] = cMix.r; c[1] = cMix.g; c[2] = cMix.b;
    });
    // Left and right raised cyan fiber rails
    for (let side = -1; side <= 1; side += 2) {
      appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
        const env = Math.sin(u * Math.PI);
        const railOff = side * 0.095 * (0.45 + 0.55 * env);
        p[0] = u; p[1] = env * archH + 0.022; p[2] = railOff;
        w[0] = 0; w[1] = 0.032 * (0.4 + 0.6 * env); w[2] = 0;
        c[0] = cA.r; c[1] = cA.g; c[2] = cA.b;
      });
    }
  } else if (style === 'hr') {
    // HR W (Buddy System Link): warm coral-gold dual-helix bond converging symmetrically.
    const archH = 0.26;
    cA.set(0xff7f66);
    cB.set(0xffd23f);

    // Central warm filament
    appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
      const env = Math.sin(u * Math.PI);
      p[0] = u; p[1] = env * archH; p[2] = 0;
      w[0] = 0; w[1] = 0.024 * (0.35 + 0.65 * env); w[2] = 0;
      cMix.copy(cB).lerp(cA, 0.35);
      c[0] = cMix.r; c[1] = cMix.g; c[2] = cMix.b;
    });
    // Dual intertwined coral + gold helices
    for (let strand = 0; strand < 2; strand++) {
      const sc = strand === 0 ? cA : cB;
      const phase = strand * Math.PI;
      appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
        const env = Math.sin(u * Math.PI);
        const ang = u * Math.PI * 5 + phase;
        const rad = 0.11 * env;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        p[0] = u; p[1] = env * archH + sa * rad; p[2] = ca * rad;
        const hw = 0.042 * (0.35 + 0.65 * env);
        w[0] = 0; w[1] = -ca * hw; w[2] = sa * hw;
        c[0] = sc.r; c[1] = sc.g; c[2] = sc.b;
      });
    }
  } else {
    // Generic tinted tether/link: neutral white arched crossed ribbon + helix (tinted via material.color).
    const archH = 0.20;
    appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
      const env = Math.sin(u * Math.PI);
      p[0] = u; p[1] = env * archH; p[2] = 0;
      w[0] = 0; w[1] = 0; w[2] = 0.055 * (0.35 + 0.65 * env);
      c[0] = 0.95; c[1] = 0.95; c[2] = 0.95;
    });
    appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
      const env = Math.sin(u * Math.PI);
      const ang = u * Math.PI * 4;
      const rad = 0.08 * env;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      p[0] = u; p[1] = env * archH + sa * rad; p[2] = ca * rad;
      const hw = 0.032 * (0.35 + 0.65 * env);
      w[0] = 0; w[1] = -ca * hw; w[2] = sa * hw;
      c[0] = 1.0; c[1] = 1.0; c[2] = 1.0;
    });
  }

  return finalizeRibbonGeo(THREE, pos, norm, col);
}

/**
 * Build a sculpted 3D rising spiral foam-vortex ribbon for Cleaner's Mop Up zone emblem.
 */
function buildCleanerVortexGeo(THREE, prim) {
  const pos = [], norm = [], col = [];
  const segs = 16;
  const cCyan = new THREE.Color(0x39c2ff);
  const cFoam = new THREE.Color(0xe6fbff);
  const cMix = new THREE.Color();

  for (let s = 0; s < 2; s++) {
    const phase = s * Math.PI;
    appendRibbonStrip(pos, norm, col, segs, (u, p, w, c) => {
      const ang = u * Math.PI * 2.6 + phase;
      const rad = 0.44 - u * 0.22;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      p[0] = ca * rad;
      p[1] = 0.04 + u * 0.72;
      p[2] = sa * rad;
      const hw = 0.055 * Math.sin(u * Math.PI);
      w[0] = 0; w[1] = hw; w[2] = 0;
      cMix.copy(cCyan).lerp(cFoam, u * 0.75);
      c[0] = cMix.r; c[1] = cMix.g; c[2] = cMix.b;
    });
  }

  const vortexRibbon = finalizeRibbonGeo(THREE, pos, norm, col);
  // Combine ribbon with 3 floating translucent soap bubbles on top
  return mergeColoredGeos(THREE, [
    { geo: vortexRibbon, color: 0xffffff },
    { geo: prim.ico(0.11, 1), shared: true, color: 0xaef2ff, pos: [0.06, 0.84, 0.04] },
    { geo: prim.ico(0.08, 1), shared: true, color: 0xe6fbff, pos: [-0.14, 0.68, 0.1] },
    { geo: prim.ico(0.065, 1), shared: true, color: 0x74e5ff, pos: [0.16, 0.52, -0.12] },
  ]);
}

function createLocalCache(THREE) {
  const geos = new Set();
  const mats = new Set();
  return {
    trackGeo: (g) => { if (g) geos.add(g); return g; },
    trackMat: (m) => { if (m) mats.add(m); return m; },
    createScratchPrimitives() {
      const map = new Map();
      const get = (k, fn) => {
        let g = map.get(k);
        if (!g) {
          const raw = fn();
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
        ico: (rad, detail = 0) => get(`i:${r(rad)},${detail}`, () => new THREE.IcosahedronGeometry(rad, detail)),
        torus: (R, tube, rSeg = 6, tSeg = 16, arc = Math.PI * 2) =>
          get(`t:${r(R)},${r(tube)},${rSeg},${tSeg},${r(arc)}`, () => new THREE.TorusGeometry(R, tube, rSeg, tSeg, arc)),
        dispose() { for (const g of map.values()) g.dispose(); map.clear(); },
      };
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      geos.clear();
      mats.clear();
    },
  };
}

export function createTetherAuraBuilders({ THREE, root, sh, SH, S, isLite = false, cache = null, groundY = null }) {
  let lite = !!isLite;
  let disposed = false;
  const gyAt = (wx, wz) => {
    if (typeof groundY !== 'function') return 0;
    const h = groundY(wx, wz);
    return fin(h) ? h : 0;
  };

  const ownCache = !cache;
  const resCache = cache || createLocalCache(THREE);
  const matSwaps = []; // { mesh, pair }
  const allGroups = [];

  const trackGeo = (g) => resCache.trackGeo(g);
  const trackMat = (m) => resCache.trackMat(m);

  // Lazy material pair: allocates only the active quality mode up front and builds the
  // counterpart on demand if setLite() flips, halving live material allocations.
  function makeSwappableMatPair(stdCfg, liteCfg) {
    const pair = {
      stdCfg,
      liteCfg,
      stdMat: lite ? null : trackMat(new THREE.MeshStandardMaterial(stdCfg)),
      liteMat: lite ? trackMat(new THREE.MeshBasicMaterial(liteCfg)) : null,
    };
    return pair;
  }

  function ensurePairMat(pair, useLite) {
    if (useLite) {
      if (!pair.liteMat) pair.liteMat = trackMat(new THREE.MeshBasicMaterial(pair.liteCfg));
      return pair.liteMat;
    }
    if (!pair.stdMat) pair.stdMat = trackMat(new THREE.MeshStandardMaterial(pair.stdCfg));
    return pair.stdMat;
  }

  function registerSwap(mesh, pair) {
    mesh.material = ensurePairMat(pair, lite);
    mesh.userData._swapPair = pair;
    matSwaps.push({ mesh, pair });
    return mesh;
  }

  function setSwapColor(mesh, col) {
    const pair = mesh.userData && mesh.userData._swapPair;
    if (pair) {
      if (pair.stdMat) pair.stdMat.color.set(col);
      if (pair.liteMat) pair.liteMat.color.set(col);
      return;
    }
    if (mesh.material && mesh.material.color) mesh.material.color.set(col);
  }

  function setSwapOpacity(mesh, op) {
    const pair = mesh.userData && mesh.userData._swapPair;
    if (pair) {
      if (pair.stdMat) pair.stdMat.opacity = op;
      if (pair.liteMat) pair.liteMat.opacity = op;
      return;
    }
    if (mesh.material) mesh.material.opacity = op;
  }

  // Scratch math objects (ZERO per-frame allocation in updateLive)
  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _scl = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _eul = new THREE.Euler();

  // Optional zero-extra-draw-call ground ring via sh (shapes.js grounds z to terrainHeight automatically)
  const addGroundShape = (type, x, y, sx, color, z = 0.09, alpha = 0.65) => {
    if (!sh || !SH) return null;
    return sh.add({ type, x: x * S, y: y * S, z, rot: 0, sx, sz: sx, color, alpha, dur: 0, prio: 1 });
  };
  const killGroundShape = (h) => { if (h && sh) sh.kill(h); };

  // =========================================================================
  // 1. SHARED SCULPTED 3D GEOMETRIES (INIT-TIME ONLY, CACHED PRIMITIVES)
  // =========================================================================
  const prim = resCache.createScratchPrimitives();

  // --- 1a. Tether & Link Beams + Data Packets ---
  const beamGeos = {
    ops: trackGeo(buildTetherBeamGeo(THREE, 'ops')),
    ticket: trackGeo(buildTetherBeamGeo(THREE, 'ticket')),
    hr: trackGeo(buildTetherBeamGeo(THREE, 'hr')),
    generic: trackGeo(buildTetherBeamGeo(THREE, 'generic')),
  };

  const packetGeos = {
    // Ops W: bright green medical-cross / diamond packet
    ops: trackGeo(mergeColoredGeos(THREE, [
      { geo: prim.box(0.065, 0.21, 0.065), shared: true, color: 0x4dff9e },
      { geo: prim.box(0.21, 0.065, 0.065), shared: true, color: 0x4dff9e },
      { geo: prim.oct(0.085, 0), shared: true, color: 0xfff3b0 },
    ])),
    // Ticket W: crisp floating document-card packet
    ticket: trackGeo(mergeColoredGeos(THREE, [
      { geo: prim.box(0.20, 0.24, 0.028), shared: true, color: 0xf4fcff },
      { geo: prim.box(0.205, 0.052, 0.036), shared: true, color: 0x48dbfb, pos: [0, 0.094, 0] },
      { geo: prim.box(0.13, 0.022, 0.034), shared: true, color: 0x7ce8ff, pos: [-0.01, 0.02, 0] },
      { geo: prim.box(0.11, 0.022, 0.034), shared: true, color: 0x7ce8ff, pos: [-0.02, -0.04, 0] },
    ])),
    // HR W: warm coral-gold sync/handshake faceted diamond node
    hr: trackGeo(mergeColoredGeos(THREE, [
      { geo: prim.oct(0.11, 0), shared: true, color: 0xffd23f },
      { geo: prim.torus(0.13, 0.026, 6, 12), shared: true, color: 0xff7f66, rot: [Math.PI * 0.38, 0, 0] },
      { geo: prim.torus(0.13, 0.026, 6, 12), shared: true, color: 0xffe699, rot: [-Math.PI * 0.38, Math.PI * 0.5, 0] },
    ])),
    // Generic octahedron chevron packet
    generic: trackGeo(mergeColoredGeos(THREE, [
      { geo: prim.oct(0.095, 0), shared: true, color: 0xffffff, scale: [1.35, 0.85, 0.85] },
    ])),
  };

  // --- 1b. Sprint W (Timebox): 3D Holographic Stopwatch Dial ---
  const timeboxBezelParts = [
    // Brushed gold outer bezel ring
    { geo: prim.torus(1.05, 0.055, 8, 28), shared: true, color: 0xf2c94c, rot: [Math.PI * 0.5, 0, 0] },
    // Cyan inner holographic ring
    { geo: prim.torus(0.86, 0.024, 6, 24), shared: true, color: 0x48dbfb, rot: [Math.PI * 0.5, 0, 0] },
    // Top 12 o'clock stopwatch crown stem & knurled cap
    { geo: prim.cyl(0.05, 0.06, 0.14, 8), shared: true, color: 0xdbe4ef, pos: [0, 0.02, -1.14], rot: [Math.PI * 0.5, 0, 0] },
    { geo: prim.cyl(0.105, 0.105, 0.075, 10), shared: true, color: 0xffd23f, pos: [0, 0.02, -1.23], rot: [Math.PI * 0.5, 0, 0] },
    // Twin angled start/reset pushers
    { geo: prim.cyl(0.045, 0.045, 0.14, 8), shared: true, color: 0x48dbfb, pos: [0.58, 0.02, -1.01], rot: [Math.PI * 0.5, 0, -0.52] },
    { geo: prim.cyl(0.045, 0.045, 0.14, 8), shared: true, color: 0x48dbfb, pos: [-0.58, 0.02, -1.01], rot: [Math.PI * 0.5, 0, 0.52] },
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const major = i % 3 === 0;
    const r = major ? 0.94 : 0.96;
    timeboxBezelParts.push({
      geo: prim.box(major ? 0.055 : 0.032, 0.045, major ? 0.16 : 0.095),
      shared: true,
      color: major ? 0xffe066 : 0x74e5ff,
      pos: [Math.sin(a) * r, 0.025, -Math.cos(a) * r],
      rot: [0, -a, 0],
    });
  }
  const timeboxBezelGeo = trackGeo(mergeColoredGeos(THREE, timeboxBezelParts));

  const timeboxNeedleGeo = trackGeo(mergeColoredGeos(THREE, [
    // Central hub cap
    { geo: prim.cyl(0.09, 0.105, 0.09, 10), shared: true, color: 0xffe066, pos: [0, 0.03, 0] },
    // Main sweeping clock-hand needle pointing to 12 o'clock (-Z)
    { geo: prim.box(0.055, 0.04, 0.80), shared: true, color: 0xe8fcff, pos: [0, 0.045, -0.40] },
    // Golden spine along needle
    { geo: prim.box(0.028, 0.052, 0.72), shared: true, color: 0xffd23f, pos: [0, 0.05, -0.36] },
    // Sharp tip diamond
    { geo: prim.cone(0.07, 0.18, 4), shared: true, color: 0x48dbfb, pos: [0, 0.045, -0.84], rot: [-Math.PI * 0.5, 0, 0] },
    // Counterweight tail
    { geo: prim.box(0.065, 0.038, 0.22), shared: true, color: 0xffd23f, pos: [0, 0.042, 0.13] },
  ]));

  // --- 1c. Cache W (Echo): NVMe Memory-Snapshot Echo Ghost ---
  const echoPrismGeo = trackGeo(mergeColoredGeos(THREE, [
    // Translucent cyan holographic crystalline core silhouette
    { geo: prim.oct(0.32, 0), shared: true, color: 0x48dbfb, pos: [0, 0.92, 0], scale: [1.0, 2.05, 0.82] },
    // 3 stacked floating NVMe memory-blade slabs + gold edge pins
    { geo: prim.box(0.54, 0.048, 0.24), shared: true, color: 0x1aa6d1, pos: [0, 0.56, 0], rot: [0, 0.18, 0] },
    { geo: prim.box(0.075, 0.052, 0.22), shared: true, color: 0xffd23f, pos: [0.27, 0.56, -0.05], rot: [0, 0.18, 0] },
    { geo: prim.box(0.58, 0.048, 0.26), shared: true, color: 0x5ce1ff, pos: [0, 0.88, 0], rot: [0, -0.22, 0] },
    { geo: prim.box(0.075, 0.052, 0.24), shared: true, color: 0xffd23f, pos: [-0.29, 0.88, -0.06], rot: [0, -0.22, 0] },
    { geo: prim.box(0.50, 0.048, 0.22), shared: true, color: 0x91e5ff, pos: [0, 1.20, 0], rot: [0, 0.12, 0] },
    { geo: prim.box(0.07, 0.052, 0.20), shared: true, color: 0xffd23f, pos: [0.25, 1.20, -0.03], rot: [0, 0.12, 0] },
    // Upper crystalline crown node
    { geo: prim.oct(0.14, 0), shared: true, color: 0xd8faff, pos: [0, 1.62, 0], scale: [0.9, 1.25, 0.9] },
  ]));

  const echoRingParts = [
    { geo: prim.torus(0.74, 0.022, 6, 24), shared: true, color: 0x48dbfb, rot: [Math.PI * 0.5, 0, 0] },
    { geo: prim.torus(0.62, 0.014, 6, 24), shared: true, color: 0xd8faff, rot: [Math.PI * 0.5, 0, 0] },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    echoRingParts.push({
      geo: prim.box(0.09, 0.048, 0.05),
      shared: true,
      color: i % 2 === 0 ? 0x72efdd : 0xffe066,
      pos: [Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68],
      rot: [0, -a, 0],
    });
  }
  const echoRingGeo = trackGeo(mergeColoredGeos(THREE, echoRingParts));

  // --- 1d. Suppress: Lockdown X-Cage ---
  const suppressPylonGeo = trackGeo(mergeColoredGeos(THREE, [
    // Armored base shoe
    { geo: prim.box(0.24, 0.12, 0.24), shared: true, color: 0x262b36, pos: [0, 0.06, 0] },
    // Gunmetal pylon column
    { geo: prim.box(0.12, 1.38, 0.12), shared: true, color: 0x353c4b, pos: [0, 0.78, 0] },
    // Glowing crimson inner containment rail (faces local -X toward center)
    { geo: prim.box(0.055, 1.18, 0.06), shared: true, color: 0xff3b4e, pos: [-0.075, 0.80, 0] },
    // Top crimson clamp emitter + gold hazard collar
    { geo: prim.box(0.20, 0.14, 0.16), shared: true, color: 0xff4757, pos: [-0.04, 1.48, 0] },
    { geo: prim.box(0.15, 0.06, 0.15), shared: true, color: 0xffb347, pos: [0, 1.36, 0] },
  ]));

  const suppressXGeo = trackGeo(mergeColoredGeos(THREE, [
    // Pulsing overhead crimson X-bars
    { geo: prim.box(1.56, 0.075, 0.12), shared: true, color: 0xff3b4e, rot: [0, Math.PI * 0.25, 0] },
    { geo: prim.box(1.56, 0.075, 0.12), shared: true, color: 0xff3b4e, rot: [0, -Math.PI * 0.25, 0] },
    // Hot inner highlight spines
    { geo: prim.box(1.44, 0.095, 0.045), shared: true, color: 0xffd4d9, rot: [0, Math.PI * 0.25, 0] },
    { geo: prim.box(1.44, 0.095, 0.045), shared: true, color: 0xffd4d9, rot: [0, -Math.PI * 0.25, 0] },
    // Center octagonal lockdown core
    { geo: prim.cyl(0.16, 0.16, 0.10, 8), shared: true, color: 0x2b2d42 },
    { geo: prim.cyl(0.095, 0.095, 0.12, 8), shared: true, color: 0xff5252 },
  ]));

  // --- 1e. Reload (Cache / Appdev): Active Timing Calibration Ring ---
  const reloadOuterParts = [
    { geo: prim.torus(1.0, 0.042, 6, 28), shared: true, color: 0xffffff, rot: [Math.PI * 0.5, 0, 0] },
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    reloadOuterParts.push({
      geo: prim.box(0.16, 0.055, 0.048),
      shared: true,
      color: 0xffffff,
      pos: [Math.cos(a) * 0.90, 0.01, Math.sin(a) * 0.90],
      rot: [0, -a, 0],
    });
  }
  const reloadOuterGeo = trackGeo(mergeColoredGeos(THREE, reloadOuterParts));

  const reloadInnerParts = [
    // Two bold opposing sweet-spot bracket arcs at sweet-spot radius 1.10 (matches prog 0.4..0.6)
    { geo: prim.torus(1.10, 0.048, 6, 14, Math.PI * 0.62), shared: true, color: 0xffffff, rot: [Math.PI * 0.5, 0, -Math.PI * 0.31] },
    { geo: prim.torus(1.10, 0.048, 6, 14, Math.PI * 0.62), shared: true, color: 0xffffff, rot: [Math.PI * 0.5, 0, Math.PI - Math.PI * 0.31] },
    // Inner and outer hairline boundaries framing the 0.4..0.6 window band (1.02..1.18)
    { geo: prim.torus(1.02, 0.014, 5, 24), shared: true, color: 0xfff3c4, rot: [Math.PI * 0.5, 0, 0] },
    { geo: prim.torus(1.18, 0.014, 5, 24), shared: true, color: 0xfff3c4, rot: [Math.PI * 0.5, 0, 0] },
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    reloadInnerParts.push({
      geo: prim.oct(0.068, 0),
      shared: true,
      color: 0xffffff,
      pos: [Math.cos(a) * 1.10, 0.03, Math.sin(a) * 1.10],
    });
  }
  const reloadInnerGeo = trackGeo(mergeColoredGeos(THREE, reloadInnerParts));

  // --- 1f. Charge (Guard / Roadmap): Directional Unstoppable Momentum Chevron Cone ---
  const chargeChevronGeo = trackGeo(mergeColoredGeos(THREE, [
    // Swept 3D V-chevron wings pointing along +X
    { geo: prim.box(0.48, 0.24, 0.075), shared: true, color: 0xdcecff, pos: [-0.15, 0, -0.23], rot: [0, 0.56, 0] },
    { geo: prim.box(0.48, 0.24, 0.075), shared: true, color: 0xdcecff, pos: [-0.15, 0, 0.23], rot: [0, -0.56, 0] },
    // Bright leading apex prow
    { geo: prim.oct(0.115, 0), shared: true, color: 0xffffff, pos: [0.08, 0, 0], scale: [1.35, 1.1, 0.9] },
  ]));

  const chargeRailGeo = trackGeo(mergeColoredGeos(THREE, [
    // Twin forward-pointing ground guide rails spanning x in [0, 1]
    { geo: prim.box(1.0, 0.035, 0.055), shared: true, color: 0xffffff, pos: [0.5, 0.04, -0.34] },
    { geo: prim.box(1.0, 0.035, 0.055), shared: true, color: 0xffffff, pos: [0.5, 0.04, 0.34] },
    // Center energy lance
    { geo: prim.box(1.0, 0.024, 0.14), shared: true, color: 0xe8f4ff, pos: [0.5, 0.03, 0] },
  ]));

  // --- 1g. Persistent Zone 3D Holo-Emblem Plinths ---
  const zonePlinthGeos = {};
  const zoneEmblemGeos = {};

  // Cleaner (Mop Up): bubbling cyan soap-swirl ring + vortex foam sculpture
  {
    const parts = [
      { geo: prim.torus(0.72, 0.046, 8, 24), shared: true, color: 0x39c2ff, rot: [Math.PI * 0.5, 0, 0] },
      { geo: prim.torus(0.52, 0.022, 6, 20), shared: true, color: 0xaef2ff, rot: [Math.PI * 0.5, 0, 0] },
    ];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const r = 0.62 + (i % 2) * 0.12;
      const br = i % 3 === 0 ? 0.11 : i % 3 === 1 ? 0.08 : 0.065;
      parts.push({
        geo: prim.ico(br, 1),
        shared: true,
        color: i % 2 === 0 ? 0xaef2ff : 0xe6fbff,
        pos: [Math.cos(a) * r, br * 0.7, Math.sin(a) * r],
      });
    }
    zonePlinthGeos.cleaner = trackGeo(mergeColoredGeos(THREE, parts));
    zoneEmblemGeos.cleaner = trackGeo(buildCleanerVortexGeo(THREE, prim));
  }

  // HR (Policy Update): golden rotating clipboard / policy seal
  {
    const parts = [
      { geo: prim.torus(0.70, 0.045, 8, 24), shared: true, color: 0xf2c94c, rot: [Math.PI * 0.5, 0, 0] },
      { geo: prim.torus(0.56, 0.02, 6, 20), shared: true, color: 0xfff3c4, rot: [Math.PI * 0.5, 0, 0] },
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI * 0.25;
      parts.push({
        geo: prim.box(0.14, 0.06, 0.08),
        shared: true,
        color: 0xffb347,
        pos: [Math.cos(a) * 0.70, 0.02, Math.sin(a) * 0.70],
        rot: [0, -a, 0],
      });
    }
    zonePlinthGeos.hr = trackGeo(mergeColoredGeos(THREE, parts));
    zoneEmblemGeos.hr = trackGeo(mergeColoredGeos(THREE, [
      // Golden clipboard slab
      { geo: prim.box(0.44, 0.58, 0.048), shared: true, color: 0xe8bc46, pos: [0, 0.44, 0] },
      // Cream policy page face
      { geo: prim.box(0.36, 0.46, 0.056), shared: true, color: 0xfff6d6, pos: [0, 0.42, 0] },
      // Top metal clip bar
      { geo: prim.box(0.22, 0.095, 0.082), shared: true, color: 0xffd23f, pos: [0, 0.72, 0] },
      // Crisp golden policy clause bars (both faces via slightly thicker bars)
      { geo: prim.box(0.24, 0.032, 0.068), shared: true, color: 0xd99b26, pos: [0, 0.54, 0] },
      { geo: prim.box(0.24, 0.032, 0.068), shared: true, color: 0xd99b26, pos: [0, 0.45, 0] },
      { geo: prim.box(0.16, 0.032, 0.068), shared: true, color: 0xd99b26, pos: [-0.04, 0.36, 0] },
      // Official circular policy seal emblem
      { geo: prim.cyl(0.095, 0.095, 0.075, 12), shared: true, color: 0xff7f66, pos: [0.11, 0.27, 0], rot: [Math.PI * 0.5, 0, 0] },
      { geo: prim.cyl(0.055, 0.055, 0.085, 10), shared: true, color: 0xffd23f, pos: [0.11, 0.27, 0], rot: [Math.PI * 0.5, 0, 0] },
    ]));
  }

  // Mod (Community Guidelines): crimson octagonal gavel / rules crest
  {
    const parts = [
      // Dark gunmetal octagonal outer frame + crimson neon inner octagon
      { geo: prim.torus(0.76, 0.052, 6, 8), shared: true, color: 0x2b2d42, rot: [Math.PI * 0.5, 0, Math.PI * 0.125] },
      { geo: prim.torus(0.64, 0.032, 6, 8), shared: true, color: 0xff4757, rot: [Math.PI * 0.5, 0, Math.PI * 0.125] },
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      parts.push({
        geo: prim.box(0.14, 0.08, 0.09),
        shared: true,
        color: 0xff4757,
        pos: [Math.cos(a) * 0.74, 0.03, Math.sin(a) * 0.74],
        rot: [0, -a, 0],
      });
    }
    zonePlinthGeos.mod = trackGeo(mergeColoredGeos(THREE, parts));
    zoneEmblemGeos.mod = trackGeo(mergeColoredGeos(THREE, [
      // Upright crimson octagonal rules crest halo
      { geo: prim.torus(0.40, 0.036, 6, 8), shared: true, color: 0xff4757, pos: [0, 0.48, 0], rot: [0, 0, Math.PI * 0.125] },
      // Tilted gavel handle
      { geo: prim.cyl(0.038, 0.046, 0.54, 8), shared: true, color: 0x3b222a, pos: [-0.08, 0.36, 0], rot: [0, 0, -0.58] },
      // Heavy octagonal gavel head
      { geo: prim.cyl(0.115, 0.115, 0.34, 8), shared: true, color: 0xff4757, pos: [0.09, 0.56, 0], rot: [0, 0, 0.99] },
      // Gold gavel end caps
      { geo: prim.cyl(0.122, 0.122, 0.045, 8), shared: true, color: 0xffd23f, pos: [-0.04, 0.65, 0], rot: [0, 0, 0.99] },
      { geo: prim.cyl(0.122, 0.122, 0.045, 8), shared: true, color: 0xffd23f, pos: [0.22, 0.47, 0], rot: [0, 0, 0.99] },
    ]));
  }

  // Ledger (Compound Interest): spinning golden percentage / coin gyro ring
  {
    const parts = [
      { geo: prim.torus(0.74, 0.048, 8, 24), shared: true, color: 0xf5b700, rot: [Math.PI * 0.5, 0, 0] },
      { geo: prim.torus(0.56, 0.022, 6, 20), shared: true, color: 0x55efc4, rot: [Math.PI * 0.5, 0, 0] },
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      parts.push({
        geo: prim.box(0.09, 0.055, 0.045),
        shared: true,
        color: 0xffeaa7,
        pos: [Math.cos(a) * 0.74, 0.02, Math.sin(a) * 0.74],
        rot: [0, -a, 0],
      });
    }
    zonePlinthGeos.ledger = trackGeo(mergeColoredGeos(THREE, parts));
    zoneEmblemGeos.ledger = trackGeo(mergeColoredGeos(THREE, [
      // Vertical golden coin-gyro gimbal ring
      { geo: prim.torus(0.42, 0.034, 8, 22), shared: true, color: 0xffc312, pos: [0, 0.48, 0] },
      // Sculpted 3D '%' percentage symbol: diagonal slash + twin coin discs
      { geo: prim.box(0.068, 0.54, 0.065), shared: true, color: 0xffeaa7, pos: [0, 0.48, 0], rot: [0, 0, -0.58] },
      { geo: prim.cyl(0.105, 0.105, 0.06, 12), shared: true, color: 0xffc312, pos: [-0.15, 0.62, 0], rot: [Math.PI * 0.5, 0, 0] },
      { geo: prim.cyl(0.055, 0.055, 0.072, 10), shared: true, color: 0x55efc4, pos: [-0.15, 0.62, 0], rot: [Math.PI * 0.5, 0, 0] },
      { geo: prim.cyl(0.105, 0.105, 0.06, 12), shared: true, color: 0xffc312, pos: [0.15, 0.34, 0], rot: [Math.PI * 0.5, 0, 0] },
      { geo: prim.cyl(0.055, 0.055, 0.072, 10), shared: true, color: 0x55efc4, pos: [0.15, 0.34, 0], rot: [Math.PI * 0.5, 0, 0] },
    ]));
  }

  // Generic zone holo-plinth fallback (tinted via material.color)
  zonePlinthGeos.generic = trackGeo(mergeColoredGeos(THREE, [
    { geo: prim.torus(0.68, 0.042, 6, 6), shared: true, color: 0xffffff, rot: [Math.PI * 0.5, 0, 0] },
    { geo: prim.torus(0.48, 0.02, 5, 6), shared: true, color: 0xe6f4ff, rot: [Math.PI * 0.5, 0, Math.PI / 6] },
  ]));
  zoneEmblemGeos.generic = trackGeo(mergeColoredGeos(THREE, [
    { geo: prim.oct(0.24, 0), shared: true, color: 0xffffff, pos: [0, 0.48, 0], scale: [0.85, 1.35, 0.85] },
    { geo: prim.torus(0.32, 0.022, 6, 14), shared: true, color: 0xe6f4ff, pos: [0, 0.48, 0], rot: [Math.PI * 0.35, 0, 0] },
  ]));

  // All merged runtime geometries are built; release init-time scratch templates immediately.
  prim.dispose();

  // =========================================================================
  // 2. POOLS (<= 2 DRAW CALLS PER POOLED GROUP)
  // =========================================================================

  function makePool(createFn) {
    const free = [];
    return {
      free,
      get() {
        const g = free.pop() || createFn();
        g.userData._inPool = false;
        g.visible = true;
        return g;
      },
      put(g) {
        if (!g || g.userData._inPool) return;
        g.userData._inPool = true;
        g.visible = false;
        if (g.userData.groundH) {
          killGroundShape(g.userData.groundH);
          g.userData.groundH = null;
        }
        free.push(g);
      },
    };
  }

  function registerGroup(g, pool) {
    g.visible = false;
    g.userData.pool = pool;
    g.userData._inPool = true;
    g.userData.groundH = null;
    if (root) root.add(g);
    allGroups.push(g);
    return g;
  }

  // --- 2a. Tether & Link Pools (per variant: ops, ticket, hr, generic) ---
  const tetherPools = {};
  for (const variant of ['ops', 'ticket', 'hr', 'generic']) {
    const p = makePool(() => {
      const g = new THREE.Group();
      g.name = 'fx-tether-' + variant;

      // Draw call 1: 3D arched ribbon/helix beam
      const beamMat = trackMat(new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const beam = new THREE.Mesh(beamGeos[variant], beamMat);
      beam.renderOrder = 10;
      beam.frustumCulled = false;

      // Draw call 2: InstancedMesh of 3 traveling sculpted data-packet beads
      const pktPair = makeSwappableMatPair(
        {
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.22,
          metalness: 0.25,
          emissive: variant === 'ops' ? 0x1e8449 : variant === 'ticket' ? 0x1a7896 : variant === 'hr' ? 0x9c4520 : 0x2c3e50,
          emissiveIntensity: 0.85,
          transparent: true,
          opacity: 0.96,
          toneMapped: false,
        },
        {
          color: 0xffffff,
          vertexColors: true,
          transparent: true,
          opacity: 0.95,
          toneMapped: false,
        }
      );
      const packets = new THREE.InstancedMesh(packetGeos[variant], ensurePairMat(pktPair, lite), 3);
      registerSwap(packets, pktPair);
      packets.count = lite ? 1 : 3;
      packets.renderOrder = 11;
      packets.frustumCulled = false;

      g.add(beam, packets);
      g.userData = {
        kind: 'tether',
        variant,
        beam,
        packets,
        archH: variant === 'ops' ? 0.22 : variant === 'ticket' ? 0.24 : variant === 'hr' ? 0.26 : 0.20,
      };
      return registerGroup(g, p);
    });
    tetherPools[variant] = p;
  }

  // --- 2b. Timebox Pool (Sprint W Stopwatch Dial) ---
  const timeboxPool = makePool(() => {
    const g = new THREE.Group();
    g.name = 'fx-timebox';

    // Draw call 1: sculpted brushed-gold/cyan stopwatch bezel dial
    const bezPair = makeSwappableMatPair(
      {
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.28,
        metalness: 0.72,
        emissive: 0x26200c,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.94,
        toneMapped: false,
      },
      {
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        toneMapped: false,
      }
    );
    const bezel = new THREE.Mesh(timeboxBezelGeo, ensurePairMat(bezPair, lite));
    registerSwap(bezel, bezPair);
    bezel.renderOrder = 9;
    bezel.frustumCulled = false;

    // Draw call 2: live sweeping clock-hand needle
    const needleMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      toneMapped: false,
    }));
    const needle = new THREE.Mesh(timeboxNeedleGeo, needleMat);
    needle.renderOrder = 10;
    needle.frustumCulled = false;

    g.add(bezel, needle);
    g.userData = { kind: 'timebox', bezel, needle };
    return registerGroup(g, timeboxPool);
  });

  // --- 2c. Echo Pool (Cache W NVMe Memory-Snapshot Ghost) ---
  const echoPool = makePool(() => {
    const g = new THREE.Group();
    g.name = 'fx-echo';

    // Draw call 1: translucent crystalline silhouette + stacked NVMe memory blades
    const prismPair = makeSwappableMatPair(
      {
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.18,
        metalness: 0.35,
        emissive: 0x1b7fa3,
        emissiveIntensity: 0.7,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      },
      {
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }
    );
    const prism = new THREE.Mesh(echoPrismGeo, ensurePairMat(prismPair, lite));
    registerSwap(prism, prismPair);
    prism.renderOrder = 10;
    prism.frustumCulled = false;

    // Draw call 2: rotating holographic memory-address ring
    const ringMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    const ring = new THREE.Mesh(echoRingGeo, ringMat);
    ring.position.y = 0.88;
    ring.rotation.x = 0.22;
    ring.renderOrder = 11;
    ring.frustumCulled = false;

    g.add(prism, ring);
    g.userData = { kind: 'echo', prism, ring };
    return registerGroup(g, echoPool);
  });

  // --- 2d. Suppress Pool (Lockdown X-Cage) ---
  const suppressPool = makePool(() => {
    const g = new THREE.Group();
    g.name = 'fx-suppress';

    // Draw call 1: 4 angled crimson containment corner pylons
    const pylonPair = makeSwappableMatPair(
      {
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.34,
        metalness: 0.62,
        emissive: 0x4a0e16,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.95,
        toneMapped: false,
      },
      {
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        toneMapped: false,
      }
    );
    const pylons = new THREE.InstancedMesh(suppressPylonGeo, ensurePairMat(pylonPair, lite), 4);
    registerSwap(pylons, pylonPair);
    pylons.renderOrder = 9;
    pylons.frustumCulled = false;

    // Draw call 2: overhead pulsing X-bars
    const xMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    const xbars = new THREE.Mesh(suppressXGeo, xMat);
    xbars.position.y = 1.62;
    xbars.renderOrder = 11;
    xbars.frustumCulled = false;

    g.add(pylons, xbars);
    g.userData = { kind: 'suppress', pylons, xbars };
    return registerGroup(g, suppressPool);
  });

  // --- 2e. Reload Pool (Active Timing Calibration Ring) ---
  const reloadPool = makePool(() => {
    const g = new THREE.Group();
    g.name = 'fx-reload';

    // Draw call 1: outer shrinking cyan calibration ring
    const outerMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0x5cc8ff,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    const outerRing = new THREE.Mesh(reloadOuterGeo, outerMat);
    outerRing.position.y = 0.16;
    outerRing.renderOrder = 9;
    outerRing.frustumCulled = false;

    // Draw call 2: inner golden sweet-spot bracket
    const innerMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    const innerBracket = new THREE.Mesh(reloadInnerGeo, innerMat);
    innerBracket.position.y = 0.18;
    innerBracket.renderOrder = 10;
    innerBracket.frustumCulled = false;

    g.add(outerRing, innerBracket);
    g.userData = { kind: 'reload', outerRing, innerBracket, winFrom: 0.4, winTo: 0.6, jammed: false };
    return registerGroup(g, reloadPool);
  });

  // --- 2f. Charge Pool (Directional Unstoppable Momentum Chevron Cone) ---
  const chargePool = makePool(() => {
    const g = new THREE.Group();
    g.name = 'fx-charge';

    // Draw call 1: 3 stacked forward-pointing 3D momentum chevrons
    const chevMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));
    const chevrons = new THREE.InstancedMesh(chargeChevronGeo, chevMat, 3);
    chevrons.count = lite ? 2 : 3;
    chevrons.renderOrder = 10;
    chevrons.frustumCulled = false;

    // Draw call 2: translucent directional momentum guide rails
    const railMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    const rail = new THREE.Mesh(chargeRailGeo, railMat);
    rail.renderOrder = 9;
    rail.frustumCulled = false;

    g.add(chevrons, rail);
    g.userData = { kind: 'charge', chevrons, rail, maxDur: 1.2 };
    return registerGroup(g, chargePool);
  });

  // --- 2g. Persistent Zone Holo-Emblem Plinth Pools ---
  const zonePools = {};
  for (const variant of ['cleaner', 'hr', 'mod', 'ledger', 'generic']) {
    const p = makePool(() => {
      const g = new THREE.Group();
      g.name = 'fx-zone-' + variant;

      const emissiveHex =
        variant === 'cleaner' ? 0x104c66 :
        variant === 'hr' ? 0x45320c :
        variant === 'mod' ? 0x4c0d16 :
        variant === 'ledger' ? 0x4a3608 : 0x222a33;

      // Draw call 1: sculpted ground holo-plinth ring
      const plinthPair = makeSwappableMatPair(
        {
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.30,
          metalness: 0.55,
          emissive: emissiveHex,
          emissiveIntensity: 0.65,
          transparent: true,
          opacity: 0.88,
          toneMapped: false,
        },
        {
          color: 0xffffff,
          vertexColors: true,
          transparent: true,
          opacity: 0.84,
          toneMapped: false,
        }
      );
      const plinth = new THREE.Mesh(zonePlinthGeos[variant], ensurePairMat(plinthPair, lite));
      registerSwap(plinth, plinthPair);
      plinth.position.y = 0.12;
      plinth.renderOrder = 8;
      plinth.frustumCulled = false;

      // Draw call 2: floating rotating 3D holo-emblem sculpture
      const embPair = makeSwappableMatPair(
        {
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.22,
          metalness: 0.45,
          emissive: emissiveHex,
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        },
        {
          color: 0xffffff,
          vertexColors: true,
          transparent: true,
          opacity: 0.90,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        }
      );
      const emblem = new THREE.Mesh(zoneEmblemGeos[variant], ensurePairMat(embPair, lite));
      registerSwap(emblem, embPair);
      emblem.position.y = 0.24;
      emblem.renderOrder = 10;
      emblem.frustumCulled = false;

      g.add(plinth, emblem);
      g.userData = { kind: 'zone', variant, plinth, emblem };
      return registerGroup(g, p);
    });
    zonePools[variant] = p;
  }

  // =========================================================================
  // 3. STANDALONE ACQUIRE / RELEASE FOR ECHO & TIMEBOX
  // =========================================================================

  function acquireEcho(col) {
    if (disposed) return null;
    const g = echoPool.get();
    const tintCol = fin(col) ? col : 0x48dbfb;
    setSwapColor(g.userData.prism, 0xffffff);
    g.userData.ring.material.color.set(0xffffff);
    g.userData.col = tintCol;
    g.scale.setScalar(1);
    g.rotation.set(0, 0, 0);
    return g;
  }

  function releaseEcho(g) {
    if (!g) return;
    echoPool.put(g);
  }

  function acquireTimebox(col) {
    if (disposed) return null;
    const g = timeboxPool.get();
    const tintCol = fin(col) ? col : 0xffe066;
    setSwapColor(g.userData.bezel, 0xffffff);
    g.userData.needle.material.color.set(0xffffff);
    g.userData.needle.rotation.y = 0;
    g.userData.col = tintCol;
    g.scale.setScalar(1);
    return g;
  }

  function releaseTimebox(g) {
    if (!g) return;
    timeboxPool.put(g);
  }

  // =========================================================================
  // 4. UNIFIED LIVE LIFECYCLE (ACQUIRE / UPDATE / RELEASE)
  // =========================================================================

  function acquireLive(rec, m, ownerChamp) {
    if (disposed || !rec) return null;
    if (rec._ta) releaseLive(rec);

    const kind = rec.kind || (m && m.kind) || '';
    const champId = resolveChampId(ownerChamp, m);
    const col = fin(rec.col) ? rec.col : (m && fin(m.color) ? m.color : 0xffffff);
    let g = null;

    if (kind === 'tether' || kind === 'link') {
      const variant =
        champId === 'ops' ? 'ops' :
        champId === 'ticket' ? 'ticket' :
        (champId === 'hr' || kind === 'link') ? 'hr' : 'generic';
      g = tetherPools[variant].get();
      const ud = g.userData;
      ud.col = col;
      ud.packets.count = lite ? 1 : 3;
      if (variant === 'generic') {
        ud.beam.material.color.set(col);
        setSwapColor(ud.packets, col);
      } else {
        ud.beam.material.color.set(0xffffff);
        setSwapColor(ud.packets, 0xffffff);
      }
      g.visible = false; // Shown on first valid A & B frame in updateLive
    } else if (kind === 'timebox') {
      g = acquireTimebox(col);
      if (g) {
        g.userData.groundH = addGroundShape(SH && SH.RING, rec.x || 0, rec.y || 0, 1.15, 0xffe066, 0.08, 0.45);
        g.visible = false;
      }
    } else if (kind === 'echo') {
      g = acquireEcho(col);
      if (g) {
        g.userData.groundH = addGroundShape(SH && SH.HEX, rec.x || 0, rec.y || 0, 0.95, 0x48dbfb, 0.09, 0.55);
        g.visible = false;
      }
    } else if (kind === 'suppress') {
      g = suppressPool.get();
      g.userData.col = col;
      g.userData.groundH = addGroundShape(SH && SH.RING, rec.x || 0, rec.y || 0, 1.05, 0xd63031, 0.10, 0.7);
      g.visible = false;
    } else if (kind === 'reload') {
      g = reloadPool.get();
      const ud = g.userData;
      const ms = (m && fin(m.ms) && m.ms > 0) ? m.ms : Math.max(100, (rec.dur || 1) * 1000);
      const hasWindow = m && fin(m.from) && fin(m.to);
      ud.jammed = !!(hasWindow && m.from === 0 && m.to === 0);
      ud.winFrom = hasWindow && !ud.jammed ? clamp(m.from / ms, 0, 1) : 0.4;
      ud.winTo = hasWindow && !ud.jammed ? clamp(m.to / ms, 0, 1) : 0.6;
      ud.col = col;
      g.visible = false;
    } else if (kind === 'charge') {
      g = chargePool.get();
      const ud = g.userData;
      ud.col = col;
      ud.maxDur = (m && fin(m.maxMs) && m.maxMs > 0) ? m.maxMs / 1000 : 1.2;
      ud.chevrons.count = lite ? 2 : 3;
      ud.chevrons.material.color.set(col);
      ud.rail.material.color.set(col);
      ud.groundH = addGroundShape(SH && SH.RING, rec.x || 0, rec.y || 0, 0.7, col, 0.10, 0.65);
      g.visible = false;
    } else {
      // Persistent zone (cleaner / hr / mod / ledger) or generic fallback
      const variant = ZONE_VARIANTS.has(champId) ? champId : 'generic';
      g = zonePools[variant].get();
      const ud = g.userData;
      ud.col = col;
      if (variant === 'generic') {
        setSwapColor(ud.plinth, col);
        setSwapColor(ud.emblem, col);
      } else {
        setSwapColor(ud.plinth, 0xffffff);
        setSwapColor(ud.emblem, 0xffffff);
      }
      if (fin(rec.x, rec.y)) {
        const wx = rec.x * S, wz = rec.y * S;
        g.position.set(wx, gyAt(wx, wz), wz);
        g.visible = true;
      } else {
        g.visible = false;
      }
    }

    rec._ta = g;
    return g;
  }

  function updateLive(rec, A, B, dt, time) {
    if (disposed || !rec || !rec._ta) return;
    const g = rec._ta;
    const ud = g.userData;
    const kind = rec.kind || ud.kind;
    const ph = fin(rec.ph) ? rec.ph : 0;
    const dur = Math.max(0.1, fin(rec.dur) ? rec.dur : 1);
    const left = fin(rec.left) ? rec.left : dur;
    const fade = kind === 'charge' ? 1 : (left < 0.25 ? clamp(left / 0.25, 0, 1) : 1);

    // --- 1. Tethers & Links ---
    if (kind === 'tether' || kind === 'link') {
      if (!A || !B || !fin(A.x, A.y) || !fin(B.x, B.y)) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const ax = A.x * S, az = A.y * S;
      const bx = B.x * S, bz = B.y * S;
      const gyBeam = (gyAt(ax, az) + gyAt(bx, bz)) * 0.5;
      const dx = bx - ax, dz = bz - az;
      const L = Math.max(0.05, Math.hypot(dx, dz));
      const ang = Math.atan2(dz, dx);
      const archH = ud.archH || 0.22;
      const pulse = 0.8 + 0.2 * Math.sin(time * 9 + ph);

      // Beam sits in world coordinates directly from A -> B
      ud.beam.position.set(ax, gyBeam + 0.88, az);
      ud.beam.rotation.set(0, -ang, 0);
      ud.beam.scale.set(L, 1, 1);
      ud.beam.material.opacity = 0.86 * pulse * fade;

      // Traveling data packets along arched path (zero allocation)
      const packets = ud.packets;
      const count = lite ? 1 : 3;
      packets.count = count;
      setSwapOpacity(packets, 0.96 * fade);

      if (ud.variant === 'hr') {
        // Buddy System Link: bidirectional converging streams + pulsing midpoint sync node
        if (count === 1) {
          const mp = 1.05 + 0.22 * Math.sin(time * 8 + ph);
          _pos.set((ax + bx) * 0.5, gyBeam + 0.88 + archH, (az + bz) * 0.5);
          _eul.set(time * 1.6, time * 2.8, 0);
          _quat.setFromEuler(_eul);
          _scl.set(mp, mp, mp);
          _m4.compose(_pos, _quat, _scl);
          packets.setMatrixAt(0, _m4);
        } else {
          const uHalf = (time * 0.85 + ph * 0.17) % 0.5;
          // Instance 0: A -> midpoint
          const u0 = uHalf;
          const env0 = Math.sin(u0 * Math.PI);
          const sc0 = (0.55 + 0.45 * Math.sin(u0 * Math.PI * 2)) * fade;
          _pos.set(ax + dx * u0, gyBeam + 0.88 + env0 * archH, az + dz * u0);
          _eul.set(time * 3.0, -ang, time * 2.0);
          _quat.setFromEuler(_eul);
          _scl.set(sc0, sc0, sc0);
          _m4.compose(_pos, _quat, _scl);
          packets.setMatrixAt(0, _m4);

          // Instance 1: B -> midpoint
          const u1 = 1 - uHalf;
          const env1 = Math.sin(u1 * Math.PI);
          _pos.set(ax + dx * u1, gyBeam + 0.88 + env1 * archH, az + dz * u1);
          _eul.set(-time * 3.0, -ang + Math.PI, -time * 2.0);
          _quat.setFromEuler(_eul);
          _scl.set(sc0, sc0, sc0);
          _m4.compose(_pos, _quat, _scl);
          packets.setMatrixAt(1, _m4);

          // Instance 2: midpoint pulsing handshake core
          const mp = (1.12 + 0.24 * Math.sin(time * 9 + ph)) * fade;
          _pos.set((ax + bx) * 0.5, gyBeam + 0.88 + archH, (az + bz) * 0.5);
          _eul.set(time * 1.4, -time * 3.2, time * 0.9);
          _quat.setFromEuler(_eul);
          _scl.set(mp, mp, mp);
          _m4.compose(_pos, _quat, _scl);
          packets.setMatrixAt(2, _m4);
        }
      } else {
        // Unidirectional data-packet stream A -> B (Ops medical-cross, Ticket doc-cards, generic chevrons)
        const speed = ud.variant === 'ops' ? 0.92 : ud.variant === 'ticket' ? 0.78 : 0.85;
        for (let i = 0; i < count; i++) {
          const u = (time * speed + i / count + ph * 0.13) % 1;
          const env = Math.sin(u * Math.PI);
          const edgeScale = u < 0.12 ? u / 0.12 : u > 0.88 ? (1 - u) / 0.12 : 1;
          const sc = (0.88 + 0.22 * env) * edgeScale * fade;
          _pos.set(ax + dx * u, gyBeam + 0.88 + env * archH, az + dz * u);
          if (ud.variant === 'ticket') {
            // Crisp floating doc card facing travel direction with gentle flutter
            _eul.set(Math.sin(time * 5 + i * 2) * 0.18, -ang + Math.PI * 0.5 + Math.sin(time * 3 + i) * 0.25, 0.12);
          } else if (ud.variant === 'ops') {
            // Upright spinning medical cross-diamond
            _eul.set(0, time * 3.6 + i * 1.5, Math.sin(time * 4 + i) * 0.15);
          } else {
            _eul.set(time * 2.5, -ang, 0);
          }
          _quat.setFromEuler(_eul);
          _scl.set(sc, sc, sc);
          _m4.compose(_pos, _quat, _scl);
          packets.setMatrixAt(i, _m4);
        }
      }
      packets.instanceMatrix.needsUpdate = true;
      return;
    }

    // --- 2. Sprint W (Timebox): 3D Holographic Stopwatch Dial ---
    if (kind === 'timebox') {
      if (!A || !fin(A.x, A.y)) {
        g.visible = false;
        if (ud.groundH) ud.groundH.a = 0;
        return;
      }
      g.visible = true;
      const wx = A.x * S, wz = A.y * S, gy = gyAt(wx, wz);
      const frac = clamp(left / dur, 0, 1);
      const shrink = 0.62 + frac * 0.54;
      const urgent = frac < 0.28 ? (0.78 + 0.22 * Math.sin(time * 22)) : 1;

      g.position.set(wx, gy + 0.22 + Math.sin(time * 4.5 + ph) * 0.025, wz);
      g.scale.setScalar(shrink);
      ud.bezel.rotation.y = Math.sin(time * 1.2 + ph) * 0.06;
      // Sweep needle clockwise as timebox ticks down from 1 -> 0
      ud.needle.rotation.y = -(1 - frac) * TAU;
      setSwapOpacity(ud.bezel, 0.92 * urgent * fade);
      ud.needle.material.opacity = 0.96 * fade;

      if (ud.groundH && sh) {
        sh.set(ud.groundH, wx, wz, 0.08, time * 1.2);
        ud.groundH.sx = 0.68 + frac * 0.56;
        ud.groundH.a = 0.42 * urgent * fade;
      }
      return;
    }

    // --- 3. Cache W (Echo): NVMe Memory-Snapshot Ghost ---
    if (kind === 'echo') {
      const hasPos = (A && fin(A.x, A.y)) || fin(rec.x, rec.y);
      if (!hasPos) {
        g.visible = false;
        if (ud.groundH) ud.groundH.a = 0;
        return;
      }
      g.visible = true;
      const wx = (A && fin(A.x, A.y) ? A.x : rec.x) * S;
      const wz = (A && fin(A.x, A.y) ? A.y : rec.y) * S;
      const gy = gyAt(wx, wz);
      const bob = Math.sin(time * 3.6 + ph) * 0.08;
      const flicker = 0.88 + 0.12 * Math.sin(time * 13 + ph);

      g.position.set(wx, gy + 0.06 + bob, wz);
      ud.prism.rotation.y = time * 0.95;
      ud.ring.rotation.y = -time * 2.2;
      ud.ring.rotation.z = Math.sin(time * 2.1 + ph) * 0.16;
      setSwapOpacity(ud.prism, 0.66 * flicker * fade);
      ud.ring.material.opacity = 0.88 * flicker * fade;

      if (ud.groundH && sh) {
        sh.set(ud.groundH, wx, wz, 0.09, -time * 1.3);
        ud.groundH.sx = 0.92 + 0.08 * Math.sin(time * 5);
        ud.groundH.a = 0.52 * fade;
      }
      return;
    }

    // --- 4. Suppress: Lockdown X-Cage ---
    if (kind === 'suppress') {
      if (!A || !fin(A.x, A.y)) {
        g.visible = false;
        if (ud.groundH) ud.groundH.a = 0;
        return;
      }
      g.visible = true;
      const wx = A.x * S, wz = A.y * S, gy = gyAt(wx, wz);
      const elapsed = Math.max(0, dur - left);
      const clampIn = clamp(elapsed / 0.22, 0, 1);
      const pulse = 0.76 + 0.24 * Math.sin(time * 14 + ph);
      const rad = 1.18 - clampIn * 0.42 + 0.03 * Math.sin(time * 16);
      const lean = 0.22 + clampIn * 0.14;

      g.position.set(wx, gy, wz);
      const pylons = ud.pylons;
      setSwapOpacity(pylons, 0.95 * fade);
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI * 0.5) + Math.PI * 0.25;
        _pos.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
        // Face inward (-X points to center) and tilt top inward around local Z
        _eul.set(0, -a, lean);
        _quat.setFromEuler(_eul);
        _scl.set(1, 0.85 + clampIn * 0.18, 1);
        _m4.compose(_pos, _quat, _scl);
        pylons.setMatrixAt(i, _m4);
      }
      pylons.instanceMatrix.needsUpdate = true;

      ud.xbars.position.y = 1.62 + 0.05 * Math.sin(time * 10);
      ud.xbars.rotation.y = Math.sin(time * 8) * 0.09;
      const xs = 0.92 + 0.08 * pulse;
      ud.xbars.scale.set(xs, 1, xs);
      ud.xbars.material.opacity = 0.94 * pulse * fade;

      if (ud.groundH && sh) {
        sh.set(ud.groundH, wx, wz, 0.10, time * 1.4);
        ud.groundH.sx = rad * 1.25;
        ud.groundH.a = 0.72 * pulse * fade;
      }
      return;
    }

    // --- 5. Reload (Cache / Appdev): Active Timing Calibration Ring ---
    if (kind === 'reload') {
      if (!A || !fin(A.x, A.y)) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const wx = A.x * S, wz = A.y * S, gy = gyAt(wx, wz);
      const prog = clamp(1 - left / dur, 0, 1);
      const inWin = !ud.jammed && prog >= ud.winFrom && prog <= ud.winTo;

      g.position.set(wx, gy, wz);

      // Outer calibration ring shrinks from 1.50 -> 0.70, crossing sweet-spot radius 1.10 at prog = 0.50
      const outerScale = 1.50 - prog * 0.80;
      ud.outerRing.scale.set(outerScale, 1, outerScale);
      ud.outerRing.rotation.y = time * 2.4;
      ud.outerRing.material.color.set(ud.jammed ? 0xff6b57 : inWin ? 0xffd23f : 0x5cc8ff);
      ud.outerRing.material.opacity = (inWin ? 1.0 : 0.88) * fade;

      // Inner sweet-spot bracket flashes bright gold inside 0.4..0.6 window
      ud.innerBracket.visible = !ud.jammed;
      if (!ud.jammed) {
        const flash = inWin ? (1.06 + 0.06 * Math.sin(time * 28)) : 1.0;
        ud.innerBracket.scale.set(flash, 1, flash);
        ud.innerBracket.rotation.y = -time * (inWin ? 3.2 : 1.5);
        ud.innerBracket.material.color.set(inWin ? 0xfff0a0 : 0xffc83d);
        ud.innerBracket.material.opacity = (inWin ? 1.0 : 0.42) * fade;
      }
      return;
    }

    // --- 6. Charge (Guard / Roadmap): Directional Unstoppable Momentum Chevron Cone ---
    if (kind === 'charge') {
      if (!A || !fin(A.x, A.y)) {
        g.visible = false;
        if (ud.groundH) ud.groundH.a = 0;
        return;
      }
      g.visible = true;
      const wx = A.x * S, wz = A.y * S, gy = gyAt(wx, wz);
      const elapsed = Math.max(0, dur - left);
      const frac = clamp(elapsed / Math.max(0.2, ud.maxDur || 1.2), 0, 1);
      const ang = fin(A.facing) ? A.facing : 0;
      const cosA = Math.cos(ang), sinA = Math.sin(ang);

      // Align entire group to champion position + facing (+X = forward)
      g.position.set(wx, gy, wz);
      g.rotation.set(0, -ang, 0);

      const chevrons = ud.chevrons;
      const count = lite ? 2 : 3;
      chevrons.count = count;
      const pulse = 0.78 + 0.22 * Math.sin(time * 16 + ph);
      chevrons.material.opacity = (0.58 + frac * 0.36) * pulse;

      const spacing = 0.56 + frac * 0.44;
      for (let i = 0; i < count; i++) {
        const wave = ((time * 2.5 - i * 0.28) % 1 + 1) % 1;
        const dist = 0.85 + i * spacing + wave * 0.26;
        // Taper front chevrons slightly to read as a forward momentum cone
        const taper = 1.12 - i * 0.16;
        const sc = (0.72 + frac * 0.48) * taper * (0.9 + 0.14 * Math.sin(wave * Math.PI));
        _pos.set(dist, 0.56 + 0.04 * Math.sin(time * 12 + i), 0);
        _eul.set(0, 0, -0.14);
        _quat.setFromEuler(_eul);
        _scl.set(sc, sc * 0.95, sc * 1.15);
        _m4.compose(_pos, _quat, _scl);
        chevrons.setMatrixAt(i, _m4);
      }
      chevrons.instanceMatrix.needsUpdate = true;

      const coneLen = 1.25 + frac * 2.35;
      ud.rail.position.set(0.35, 0.04, 0);
      ud.rail.scale.set(coneLen, 1, 0.85 + frac * 0.35);
      ud.rail.material.opacity = (0.34 + frac * 0.32) * pulse;

      if (ud.groundH && sh) {
        sh.set(ud.groundH, wx + cosA * 0.1, wz + sinA * 0.1, 0.10, time * 3.0);
        ud.groundH.sx = 0.62 + frac * 0.72;
        ud.groundH.a = (0.55 + frac * 0.4) * pulse;
      }
      return;
    }

    // --- 7. Persistent Zone 3D Holo-Emblem Plinths ---
    if (!fin(rec.x, rec.y)) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const zwx = rec.x * S, zwz = rec.y * S;
    g.position.set(zwx, gyAt(zwx, zwz), zwz);
    const bob = Math.sin(time * 3.2 + ph) * 0.055;
    const pulse = 0.85 + 0.15 * Math.sin(time * 6 + ph);

    if (ud.variant === 'cleaner') {
      ud.plinth.rotation.y = time * 1.35;
      ud.emblem.rotation.y = -time * 2.2;
      ud.emblem.position.y = 0.22 + bob;
    } else if (ud.variant === 'hr') {
      ud.plinth.rotation.y = time * 0.65;
      ud.emblem.rotation.y = time * 1.15;
      ud.emblem.rotation.x = Math.sin(time * 2.0 + ph) * 0.12;
      ud.emblem.position.y = 0.26 + bob;
    } else if (ud.variant === 'mod') {
      ud.plinth.rotation.y = -time * 0.55;
      ud.emblem.rotation.y = time * 1.05;
      ud.emblem.rotation.z = Math.sin(time * 3.0 + ph) * 0.08;
      ud.emblem.position.y = 0.24 + bob;
    } else if (ud.variant === 'ledger') {
      ud.plinth.rotation.y = time * 0.9;
      ud.emblem.rotation.y = time * 1.85;
      ud.emblem.rotation.x = Math.sin(time * 1.8 + ph) * 0.22;
      ud.emblem.position.y = 0.24 + bob;
    } else {
      ud.plinth.rotation.y = time * 0.75;
      ud.emblem.rotation.y = -time * 1.3;
      ud.emblem.position.y = 0.22 + bob;
    }
    setSwapOpacity(ud.plinth, 0.86 * pulse * fade);
    setSwapOpacity(ud.emblem, 0.92 * fade);
  }

  function releaseLive(rec) {
    if (!rec || !rec._ta) return;
    const g = rec._ta;
    rec._ta = null;
    const pool = g.userData && g.userData.pool;
    if (pool) pool.put(g);
    else g.visible = false;
  }

  // =========================================================================
  // 5. QUALITY TOGGLE & CLEAN DISPOSAL
  // =========================================================================

  function setLite(flag) {
    lite = !!flag;
    for (let i = 0; i < matSwaps.length; i++) {
      const sw = matSwaps[i];
      const prev = sw.mesh.material;
      const next = ensurePairMat(sw.pair, lite);
      if (prev && next && prev !== next) {
        next.opacity = prev.opacity;
        if (prev.color && next.color) next.color.copy(prev.color);
      }
      sw.mesh.material = next;
    }
    for (let i = 0; i < allGroups.length; i++) {
      const ud = allGroups[i].userData;
      if (!ud) continue;
      if (ud.packets) ud.packets.count = lite ? 1 : 3;
      if (ud.chevrons) ud.chevrons.count = lite ? 2 : 3;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < allGroups.length; i++) {
      const g = allGroups[i];
      if (g.userData && g.userData.groundH) {
        killGroundShape(g.userData.groundH);
        g.userData.groundH = null;
      }
      if (g.parent) g.parent.remove(g);
    }
    allGroups.length = 0;
    matSwaps.length = 0;
    for (const k in tetherPools) tetherPools[k].free.length = 0;
    for (const k in zonePools) zonePools[k].free.length = 0;
    timeboxPool.free.length = 0;
    echoPool.free.length = 0;
    suppressPool.free.length = 0;
    reloadPool.free.length = 0;
    chargePool.free.length = 0;

    if (ownCache) resCache.dispose();
  }

  function prepareWarmup() {
    if (disposed) return () => {};
    const staged = [];
    const stagePool = (pool) => {
      const g = pool.get();
      g.position.set(0, -1000, 0);
      g.visible = true;
      staged.push([pool, g]);
    };
    for (const k in tetherPools) stagePool(tetherPools[k]);
    for (const k in zonePools) stagePool(zonePools[k]);
    stagePool(timeboxPool);
    stagePool(echoPool);
    stagePool(suppressPool);
    stagePool(reloadPool);
    stagePool(chargePool);
    return () => {
      for (let i = 0; i < staged.length; i++) {
        const [pool, g] = staged[i];
        g.position.set(0, 0, 0);
        pool.put(g);
      }
    };
  }

  return {
    acquireLive,
    updateLive,
    releaseLive,
    acquireEcho,
    releaseEcho,
    acquireTimebox,
    releaseTimebox,
    prepareWarmup,
    setLite,
    dispose,
  };
}

export default createTetherAuraBuilders;
