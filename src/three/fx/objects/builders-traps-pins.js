// Bespoke sculpted pooled 3D deployed objects for Pins, Traps, and Support Tickets.
// Subtypes:
//   nit     (lint.Q)   - Nit Red Review Pushpin + red-ink squiggle ground marker
//   block   (lint.W)   - Blocker Octagonal STOP Tripod + pulsing crimson warning ring
//   suggest (lint.E)   - Suggestion Emerald Diff-Patch Badge + glowing code-diff ring
//   exhibit (lex.W)    - Exhibit A Brass Legal Evidence Marker + rotating gold verdict ring
//   flag    (mod.Q)    - Flag Post Moderation Pennant + crimson caution ring
//   ticket  (ticket.E) - Raise Ticket Illuminated Jira Kiosk + golden-cyan ally-pull ring
// Budget: <= 2 draw calls and <= 260 triangles per deployed object, zero per-frame allocations.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SUPPORTED_KINDS = new Set(['pin', 'ticket', 'trap', 'cv']);

const SUBTYPE_CFG = {
  nit: {
    color: 0xff6b6b,
    teleColor: 0xff5e62,
    emissive1: 0x3b0c0e,
    emissive2: 0x991b22,
    baseEmissive1: 0.18,
    baseEmissive2: 0.65,
    rough1: 0.36,
    metal1: 0.35,
    rough2: 0.55,
    metal2: 0.05,
  },
  block: {
    color: 0xd63031,
    teleColor: 0xe02828,
    emissive1: 0x160a0c,
    emissive2: 0x5c0d10,
    baseEmissive1: 0.12,
    baseEmissive2: 0.38,
    rough1: 0.45,
    metal1: 0.65,
    rough2: 0.34,
    metal2: 0.22,
  },
  suggest: {
    color: 0x39e6a8,
    teleColor: 0x39e6a8,
    emissive1: 0x0b5239,
    emissive2: 0x148c61,
    baseEmissive1: 0.42,
    baseEmissive2: 0.72,
    rough1: 0.30,
    metal1: 0.25,
    rough2: 0.40,
    metal2: 0.15,
  },
  exhibit: {
    color: 0xf0c24b,
    teleColor: 0xf0c24b,
    emissive1: 0x3d2a08,
    emissive2: 0x7a5410,
    baseEmissive1: 0.24,
    baseEmissive2: 0.58,
    rough1: 0.28,
    metal1: 0.72,
    rough2: 0.32,
    metal2: 0.68,
  },
  flag: {
    color: 0xe83b4a,
    teleColor: 0xe83b4a,
    emissive1: 0x1a1d26,
    emissive2: 0x6b0e1a,
    baseEmissive1: 0.10,
    baseEmissive2: 0.40,
    rough1: 0.32,
    metal1: 0.75,
    rough2: 0.52,
    metal2: 0.12,
  },
  ticket: {
    color: 0x38d9f5,
    teleColor: 0x38d9f5,
    emissive1: 0x0b3a4a,
    emissive2: 0x5c440a,
    baseEmissive1: 0.34,
    baseEmissive2: 0.72,
    rough1: 0.34,
    metal1: 0.20,
    rough2: 0.24,
    metal2: 0.55,
  },
  cv: {
    color: 0xe0447c,
    teleColor: 0x38e4ff,
    emissive1: 0x2a1428,
    emissive2: 0x0e4d5e,
    baseEmissive1: 0.36,
    baseEmissive2: 0.68,
    rough1: 0.30,
    metal1: 0.14,
    rough2: 0.26,
    metal2: 0.45,
  },
};

function createLocalCache(THREE) {
  const geos = new Set();
  const mats = new Set();
  return {
    trackGeo: (g) => { if (g) geos.add(g); return g; },
    trackMat: (m) => { if (m) mats.add(m); return m; },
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
        oct: (rad, detail = 0) => get(`o:${r(rad)},${detail}`, () => new THREE.OctahedronGeometry(rad, detail)),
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

export function createTrapPinBuilders({ THREE, root, sh, SH, tg, S, isLite = false, cache = null, groundY = null, relationOf = null }) {
  let lite = Boolean(isLite);
  let disposed = false;
  const gyAt = (wx, wz) => {
    if (typeof groundY !== 'function') return 0;
    const h = groundY(wx, wz);
    return Number.isFinite(h) ? h : 0;
  };

  const ownCache = !cache;
  const resCache = cache || createLocalCache(THREE);
  const trackGeo = (g) => resCache.trackGeo(g);
  const trackMat = (m) => resCache.trackMat(m);
  const _col = new THREE.Color();

  const allGroups = [];

  // ---------- geometry sculpting helpers (build-time only) ----------
  const prim = resCache.createScratchPrimitives();

  const paintGeo = (geo, hex) => {
    _col.set(hex);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      arr[o] = _col.r;
      arr[o + 1] = _col.g;
      arr[o + 2] = _col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  };

  const bakeVerticalAO = (geo, yMin, yMax, minAO = 0.52, maxAO = 1.0) => {
    const pos = geo.attributes.position;
    const colAttr = geo.attributes.color;
    if (!pos || !colAttr) return geo;
    const n = pos.count;
    const span = Math.max(1e-5, yMax - yMin);
    const arr = colAttr.array;
    for (let i = 0; i < n; i++) {
      const t = Math.max(0, Math.min(1, (pos.getY(i) - yMin) / span));
      const smooth = t * t * (3 - 2 * t);
      const ao = minAO + (maxAO - minAO) * smooth;
      const o = i * 3;
      arr[o] *= ao;
      arr[o + 1] *= ao;
      arr[o + 2] *= ao;
    }
    colAttr.needsUpdate = true;
    return geo;
  };

  const mergeParts = (parts) => {
    const norm = [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const g = p.index ? p.toNonIndexed() : p;
      if (g !== p) p.dispose();
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.color) paintGeo(g, 0xffffff);
      if (g.attributes.uv) g.deleteAttribute('uv');
      norm.push(g);
    }
    const merged = mergeGeometries(norm, false);
    for (let i = 0; i < norm.length; i++) norm[i].dispose();
    return trackGeo(merged);
  };

  const makeBox = (w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0) => {
    const g = prim.box(w, h, d).clone();
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    return paintGeo(g.translate(x, y, z), hex);
  };

  const makeCyl = (rt, rb, h, seg, x, y, z, hex, rx = 0, rz = 0) => {
    const g = prim.cyl(rt, rb, h, seg).clone();
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    return paintGeo(g.translate(x, y, z), hex);
  };

  const makePolygonShape = (sides, radius, rotOffset = 0) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + rotOffset;
      const px = Math.cos(a) * radius;
      const py = Math.sin(a) * radius;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    return shape;
  };

  const makeBeveledExtrude = (shape, depth, bevel, hex, x = 0, y = 0, z = 0) => {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 1e-4,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: 0,
      bevelSegments: 1,
      curveSegments: 1,
    });
    g.translate(0, 0, -depth * 0.5);
    g.computeVertexNormals();
    return paintGeo(g.translate(x, y, z), hex);
  };

  // Flat upward-facing ring ribbon (CCW from +Y, optional radial squiggle wave).
  const makeWaveRing = (rInner, rOuter, segs, waveAmp, waveFreq, y, hex) => {
    const pos = new Float32Array(segs * 6 * 3);
    const nrm = new Float32Array(segs * 6 * 3);
    const col = new Float32Array(segs * 6 * 3);
    const c = new THREE.Color(hex);
    let p = 0;
    const writeVert = (vx, vy, vz) => {
      pos[p] = vx; pos[p + 1] = vy; pos[p + 2] = vz;
      nrm[p] = 0; nrm[p + 1] = 1; nrm[p + 2] = 0;
      col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
      p += 3;
    };
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const w0 = waveAmp ? Math.sin(a0 * waveFreq) * waveAmp : 0;
      const w1 = waveAmp ? Math.sin(a1 * waveFreq) * waveAmp : 0;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const i0x = c0 * (rInner + w0), i0z = s0 * (rInner + w0);
      const o0x = c0 * (rOuter + w0), o0z = s0 * (rOuter + w0);
      const i1x = c1 * (rInner + w1), i1z = s1 * (rInner + w1);
      const o1x = c1 * (rOuter + w1), o1z = s1 * (rOuter + w1);
      writeVert(i0x, y, i0z);
      writeVert(i1x, y, i1z);
      writeVert(o0x, y, o0z);
      writeVert(o0x, y, o0z);
      writeVert(i1x, y, i1z);
      writeVert(o1x, y, o1z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };

  // ---------- 1. nit (lint.Q) - Nit Red Review Pushpin (240 tris, 2 draws) ----------
  function buildNitGeos() {
    const needlePts = [
      new THREE.Vector2(0.003, 0.00),
      new THREE.Vector2(0.022, 0.22),
      new THREE.Vector2(0.048, 0.25),
      new THREE.Vector2(0.024, 0.27),
    ];
    const needle = paintGeo(new THREE.LatheGeometry(needlePts, 8), 0xd8e2ec);

    const headPts = [
      new THREE.Vector2(0.045, 0.26),
      new THREE.Vector2(0.185, 0.29),
      new THREE.Vector2(0.190, 0.33),
      new THREE.Vector2(0.102, 0.41),
      new THREE.Vector2(0.225, 0.49),
      new THREE.Vector2(0.205, 0.535),
      new THREE.Vector2(0.003, 0.542),
    ];
    const head = paintGeo(new THREE.LatheGeometry(headPts, 10), 0xff5e62);
    const stud = makeCyl(0.105, 0.125, 0.022, 8, 0, 0.546, 0, 0xffd6d6);
    const pinGeo = bakeVerticalAO(mergeParts([needle, head, stud]), 0.0, 0.56, 0.58, 1.0);

    const squiggleRing = makeWaveRing(0.27, 0.36, 20, 0.042, 7, 0.025, 0xff4b55);
    const baseGeo = mergeParts([squiggleRing]);
    return { g1: pinGeo, g2: baseGeo };
  }

  // ---------- 2. block (lint.W) - Blocker Octagonal STOP Tripod (252 tris, 2 draws) ----------
  function buildBlockGeos() {
    const tripodParts = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.35;
      const ca = Math.cos(a), sa = Math.sin(a);
      const leg = prim.box(0.056, 0.35, 0.064).clone();
      leg.rotateZ(-0.56);
      leg.rotateY(-a);
      leg.translate(ca * 0.145, 0.16, sa * 0.145);
      tripodParts.push(paintGeo(leg, 0x2b3240));
      tripodParts.push(makeCyl(0.062, 0.072, 0.036, 6, ca * 0.23, 0.018, sa * 0.23, 0x1d232e));
    }
    tripodParts.push(makeCyl(0.082, 0.102, 0.11, 6, 0, 0.24, 0, 0x3b4456));
    tripodParts.push(makeCyl(0.036, 0.042, 0.32, 6, 0, 0.40, 0, 0x5c677a));
    const baseGeo = bakeVerticalAO(mergeParts(tripodParts), 0.0, 0.56, 0.50, 1.0);

    const octShape = makePolygonShape(8, 0.265, Math.PI / 8);
    const signSlab = makeBeveledExtrude(octShape, 0.042, 0.018, 0xd62828, 0, 0, 0);
    const stopBar = makeBox(0.32, 0.086, 0.098, 0, 0, 0, 0xf8fafc);
    const topRivet = makeBox(0.14, 0.024, 0.090, 0, 0.145, 0, 0xffd2d2);
    const botRivet = makeBox(0.14, 0.024, 0.090, 0, -0.145, 0, 0xffd2d2);
    const signGeo = bakeVerticalAO(mergeParts([signSlab, stopBar, topRivet, botRivet]), -0.28, 0.28, 0.76, 1.0);
    return { g1: baseGeo, g2: signGeo };
  }

  // ---------- 3. suggest (lint.E) - Suggestion Emerald Diff-Patch Badge (232 tris, 2 draws) ----------
  function buildSuggestGeos() {
    const outerHex = makeBeveledExtrude(makePolygonShape(6, 0.285, Math.PI / 6), 0.044, 0.020, 0x0f8a5f, 0, 0, 0);
    const innerHex = makeBeveledExtrude(makePolygonShape(6, 0.215, Math.PI / 6), 0.064, 0.008, 0x3ef0a8, 0, 0, 0);
    const plusH = makeBox(0.24, 0.066, 0.106, 0, 0, 0, 0xeafff6);
    const plusV = makeBox(0.066, 0.24, 0.106, 0, 0, 0, 0xeafff6);
    const tick = makeBox(0.095, 0.032, 0.092, 0.155, 0.155, 0, 0xa8ffdb, 0, 0, 0.78);
    const badgeGeo = bakeVerticalAO(mergeParts([outerHex, innerHex, plusH, plusV, tick]), -0.30, 0.30, 0.72, 1.0);

    const ringParts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ringParts.push(makeBox(0.25, 0.028, 0.052, Math.cos(a) * 0.34, 0.022, Math.sin(a) * 0.34, 0x45f5b2, 0, -a + Math.PI / 2, 0));
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      ringParts.push(makeBox(0.105, 0.022, 0.022, Math.cos(a) * 0.25, 0.10 + i * 0.055, Math.sin(a) * 0.25, 0xb8ffea, 0, -a, 0));
    }
    const ringGeo = bakeVerticalAO(mergeParts(ringParts), 0.0, 0.24, 0.78, 1.0);
    return { g1: badgeGeo, g2: ringGeo };
  }

  // ---------- 4. exhibit (lex.W) - Exhibit A Brass Legal Evidence Marker (228 tris, 2 draws) ----------
  function buildExhibitGeos() {
    const tilt = 0.34;
    const tentParts = [
      makeBox(0.40, 0.044, 0.33, 0, 0.022, 0, 0x2a1d19),
      makeBox(0.36, 0.42, 0.030, 0, 0.23, 0.075, 0xe0b248, -tilt, 0, 0),
      makeBox(0.36, 0.42, 0.030, 0, 0.23, -0.075, 0xe0b248, tilt, 0, 0),
      makeCyl(0.023, 0.023, 0.37, 6, 0, 0.43, 0, 0xffdc73, 0, Math.PI / 2),
    ];
    // Embossed 'A' legs + crossbar and crimson wax seal on both front (+Z) and back (-Z) faces
    for (const sgn of [1, -1]) {
      const faceRx = -sgn * tilt;
      const zMid = sgn * 0.090;
      const zCross = sgn * 0.105;
      const legL = prim.box(0.034, 0.22, 0.018).clone();
      legL.rotateZ(-0.26);
      legL.rotateX(faceRx);
      legL.translate(-0.048, 0.245, zMid);
      const legR = prim.box(0.034, 0.22, 0.018).clone();
      legR.rotateZ(0.26);
      legR.rotateX(faceRx);
      legR.translate(0.048, 0.245, zMid);
      tentParts.push(paintGeo(legL, 0x221814));
      tentParts.push(paintGeo(legR, 0x221814));
      tentParts.push(makeBox(0.115, 0.030, 0.018, 0, 0.20, zCross, 0x221814, faceRx, 0, 0));
      tentParts.push(makeCyl(0.058, 0.066, 0.022, 6, sgn * 0.115, 0.125, sgn * 0.132, 0xb81d24, Math.PI / 2 + faceRx, 0));
    }
    const tentGeo = bakeVerticalAO(mergeParts(tentParts), 0.0, 0.45, 0.56, 1.0);

    const ringParts = [makeWaveRing(0.33, 0.40, 8, 0, 0, 0.024, 0xf0c24b)];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pip = prim.oct(0.048, 0).clone();
      pip.scale(1, 0.42, 1);
      pip.translate(Math.cos(a) * 0.37, 0.038, Math.sin(a) * 0.37);
      ringParts.push(paintGeo(pip, 0xffe484));
    }
    const ringGeo = mergeParts(ringParts);
    return { g1: tentGeo, g2: ringGeo };
  }

  // ---------- 5. flag (mod.Q) - Flag Post Moderation Pennant (212 tris, 2 draws) ----------
  function buildFlagGeos() {
    const finial = prim.oct(0.056, 0).clone();
    finial.translate(0, 0.90, 0);
    const poleGeo = bakeVerticalAO(
      mergeParts([
        makeCyl(0.195, 0.245, 0.074, 8, 0, 0.037, 0, 0x262c38),
        makeCyl(0.080, 0.128, 0.054, 8, 0, 0.096, 0, 0x5b6678),
        makeCyl(0.026, 0.034, 0.78, 8, 0, 0.49, 0, 0xd2dce8),
        paintGeo(finial, 0xffcf56),
      ]),
      0.0,
      0.95,
      0.50,
      1.0
    );

    const pennantShape = new THREE.Shape();
    pennantShape.moveTo(0.02, -0.14);
    pennantShape.lineTo(0.48, -0.095);
    pennantShape.lineTo(0.36, -0.005);
    pennantShape.lineTo(0.48, 0.085);
    pennantShape.lineTo(0.02, 0.14);
    pennantShape.closePath();

    const flagCloth = makeBeveledExtrude(pennantShape, 0.022, 0.008, 0xe0243a, 0, 0, 0);
    const exclamBar = makeBox(0.042, 0.105, 0.046, 0.17, 0.032, 0, 0xfff5f5);
    const exclamDot = makeBox(0.042, 0.036, 0.046, 0.17, -0.062, 0, 0xfff5f5);
    const ringTop = makeCyl(0.038, 0.038, 0.024, 6, 0, 0.10, 0, 0xa8b5c7);
    const ringBot = makeCyl(0.038, 0.038, 0.024, 6, 0, -0.10, 0, 0xa8b5c7);
    const pennantGeo = bakeVerticalAO(mergeParts([flagCloth, exclamBar, exclamDot, ringTop, ringBot]), -0.16, 0.16, 0.78, 1.0);
    return { g1: poleGeo, g2: pennantGeo };
  }

  // ---------- 6. ticket (ticket.E) - Raise Ticket Illuminated Jira Kiosk (200 tris, 2 draws) ----------
  function buildTicketGeos() {
    const cardShape = new THREE.Shape();
    cardShape.moveTo(-0.22, -0.26);
    cardShape.lineTo(0.22, -0.26);
    cardShape.lineTo(0.22, 0.045);
    cardShape.lineTo(0.175, 0.08);
    cardShape.lineTo(0.22, 0.115);
    cardShape.lineTo(0.22, 0.26);
    cardShape.lineTo(-0.22, 0.26);
    cardShape.lineTo(-0.22, 0.115);
    cardShape.lineTo(-0.175, 0.08);
    cardShape.lineTo(-0.22, 0.045);
    cardShape.closePath();

    const cardBody = makeBeveledExtrude(cardShape, 0.040, 0.015, 0xf1f5f9, 0, 0, 0);
    const headerBar = makeBox(0.41, 0.115, 0.080, 0, 0.175, 0, 0x1cb8f6);
    const goldStrip = makeBox(0.42, 0.034, 0.086, 0, 0.244, 0, 0xffca3a);
    const line1 = makeBox(0.28, 0.030, 0.080, -0.02, -0.02, 0, 0x2a4365);
    const line2 = makeBox(0.22, 0.030, 0.080, -0.05, -0.10, 0, 0x2a4365);
    const line3 = makeBox(0.15, 0.030, 0.080, -0.085, -0.18, 0, 0x3b82f6);
    const cardGeo = bakeVerticalAO(mergeParts([cardBody, headerBar, goldStrip, line1, line2, line3]), -0.28, 0.28, 0.74, 1.0);

    const diamond = prim.oct(0.112, 0).clone();
    diamond.scale(0.85, 1.35, 0.85);
    const arrow = prim.oct(0.044, 0).clone();
    arrow.scale(1.0, 0.65, 1.0);
    arrow.translate(0, -0.175, 0);
    const beaconParts = [paintGeo(diamond, 0xffd43b), paintGeo(arrow, 0xd8fbff)];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      beaconParts.push(makeBox(0.165, 0.022, 0.022, Math.cos(a) * 0.135, 0, Math.sin(a) * 0.135, 0x38e4ff, 0, -a + Math.PI / 2, 0));
    }
    const beaconGeo = bakeVerticalAO(mergeParts(beaconParts), -0.22, 0.18, 0.82, 1.0);
    return { g1: cardGeo, g2: beaconGeo };
  }

  // ---------- 7. cv (recruiter) - Floating Glowing Resume Sheet + Team Halo (204 tris, 2 draws) ----------
  function buildCvGeos() {
    const pageShape = new THREE.Shape();
    pageShape.moveTo(-0.20, -0.26);
    pageShape.lineTo(0.20, -0.26);
    pageShape.lineTo(0.20, 0.15);
    pageShape.lineTo(0.10, 0.26);
    pageShape.lineTo(-0.20, 0.26);
    pageShape.closePath();

    const sheet = makeBeveledExtrude(pageShape, 0.028, 0.010, 0xf8fafc, 0, 0, 0);
    const fold = makeBox(0.105, 0.105, 0.044, 0.142, 0.200, 0, 0xe2e8f0, 0, 0, 0.785);
    const topBanner = makeBox(0.27, 0.072, 0.056, -0.055, 0.190, 0, 0xe0447c);
    const avatar = makeBox(0.088, 0.088, 0.060, -0.115, 0.065, 0, 0xffd23f);
    const line1 = makeBox(0.17, 0.026, 0.058, 0.055, 0.090, 0, 0x334155);
    const line2 = makeBox(0.15, 0.026, 0.058, 0.045, 0.032, 0, 0x334155);
    const skillBar = makeBox(0.30, 0.034, 0.058, 0.0, -0.065, 0, 0x38e4ff);
    const line3 = makeBox(0.24, 0.026, 0.058, -0.03, -0.155, 0, 0x475569);
    const sheetGeo = bakeVerticalAO(mergeParts([sheet, fold, topBanner, avatar, line1, line2, skillBar, line3]), -0.28, 0.28, 0.78, 1.0);

    const haloParts = [makeWaveRing(0.28, 0.36, 12, 0, 0, 0.028, 0x38e4ff)];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pip = prim.oct(0.046, 0).clone();
      pip.scale(1.0, 0.55, 1.0);
      pip.translate(Math.cos(a) * 0.33, 0.045, Math.sin(a) * 0.33);
      haloParts.push(paintGeo(pip, 0xffd23f));
    }
    const haloGeo = mergeParts(haloParts);
    return { g1: sheetGeo, g2: haloGeo };
  }

  const GEOS = {
    nit: buildNitGeos(),
    block: buildBlockGeos(),
    suggest: buildSuggestGeos(),
    exhibit: buildExhibitGeos(),
    flag: buildFlagGeos(),
    ticket: buildTicketGeos(),
    cv: buildCvGeos(),
  };
  // All init-time merged trap/pin geometries are built; release scratch templates immediately.
  prim.dispose();

  // ---------- material factory & dynamic lite swap ----------
  const createMat = (emissiveHex, emissiveIntensity, rough, metal, useLite) => {
    if (useLite) {
      return trackMat(new THREE.MeshLambertMaterial({
        color: 0xffffff,
        vertexColors: true,
        emissive: emissiveHex,
        emissiveIntensity,
      }));
    }
    return trackMat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: emissiveHex,
      emissiveIntensity,
      roughness: rough,
      metalness: metal,
    }));
  };

  const makeSlotMaterialPair = (emissiveHex, baseEmissive, rough, metal) => {
    const slot = {
      emissiveHex,
      baseEmissive,
      rough,
      metal,
      matStd: lite ? null : createMat(emissiveHex, baseEmissive, rough, metal, false),
      matLam: lite ? createMat(emissiveHex, baseEmissive, rough, metal, true) : null,
      active: null,
    };
    slot.active = lite ? slot.matLam : slot.matStd;
    return slot;
  };

  const syncSlotLite = (mesh, slot, useLite) => {
    const prev = slot.active;
    if (useLite) {
      if (!slot.matLam) slot.matLam = createMat(slot.emissiveHex, slot.baseEmissive, slot.rough, slot.metal, true);
      slot.active = slot.matLam;
    } else {
      if (!slot.matStd) slot.matStd = createMat(slot.emissiveHex, slot.baseEmissive, slot.rough, slot.metal, false);
      slot.active = slot.matStd;
    }
    if (prev && slot.active !== prev) {
      slot.active.transparent = prev.transparent;
      slot.active.depthWrite = prev.depthWrite;
      slot.active.opacity = prev.opacity;
      slot.active.emissiveIntensity = prev.emissiveIntensity;
    }
    mesh.material = slot.active;
  };

  const applyMeshVisual = (mat, alpha, emissiveIntensity) => {
    const wantTrans = alpha < 0.99;
    if (mat.transparent !== wantTrans) {
      mat.transparent = wantTrans;
      mat.depthWrite = !wantTrans;
    }
    mat.opacity = alpha;
    mat.emissiveIntensity = emissiveIntensity;
  };

  // ---------- per-subtype object pools ----------
  const pools = {};
  const makePool = (subtype) => {
    const free = [];
    const cfg = SUBTYPE_CFG[subtype];
    const geoPair = GEOS[subtype];

    const createInstance = () => {
      const group = new THREE.Group();
      group.name = 'trap-pin-' + subtype;
      group.visible = false;

      const slot1 = makeSlotMaterialPair(cfg.emissive1, cfg.baseEmissive1, cfg.rough1, cfg.metal1);
      const slot2 = makeSlotMaterialPair(cfg.emissive2, cfg.baseEmissive2, cfg.rough2, cfg.metal2);

      const m1 = new THREE.Mesh(geoPair.g1, slot1.active);
      const m2 = new THREE.Mesh(geoPair.g2, slot2.active);
      m1.renderOrder = 7;
      m2.renderOrder = 7;

      if (subtype === 'nit') {
        m1.rotation.order = 'YXZ';
        m1.rotation.z = 0.18;
        m1.position.y = 0.12;
        m2.renderOrder = 5;
      } else if (subtype === 'block') {
        m2.position.y = 0.64;
      } else if (subtype === 'suggest') {
        m1.position.y = 0.56;
        m2.renderOrder = 6;
      } else if (subtype === 'exhibit') {
        m2.renderOrder = 5;
      } else if (subtype === 'flag') {
        m2.position.y = 0.72;
      } else if (subtype === 'ticket') {
        m1.position.y = 0.44;
        m2.position.y = 0.90;
      } else if (subtype === 'cv') {
        m1.rotation.order = 'YXZ';
        m1.position.y = 0.50;
        m1.rotation.x = -0.24;
        m2.renderOrder = 5;
      }

      group.add(m1, m2);
      root.add(group);

      const st = {
        subtype,
        cfg,
        group,
        m1,
        m2,
        slot1,
        slot2,
        hs: [],
        rec: null,
        wx: 0,
        wz: 0,
        radius: 0.7,
        phase: 0,
        teleColor: cfg.teleColor,
        hidden: false,
        released: true,
      };
      group.userData = st;
      allGroups.push(group);
      return group;
    };

    return {
      get: () => free.pop() || createInstance(),
      put: (g) => {
        g.visible = false;
        free.push(g);
      },
      free,
    };
  };

  pools.nit = makePool('nit');
  pools.block = makePool('block');
  pools.suggest = makePool('suggest');
  pools.exhibit = makePool('exhibit');
  pools.flag = makePool('flag');
  pools.ticket = makePool('ticket');
  pools.cv = makePool('cv');

  // ---------- subtype resolution ----------
  const resolveSubtype = (rec, m, ownerChamp) => {
    const kind = (m && m.kind) || (rec && rec.kind) || '';
    const pin = (m && m.pin) || '';
    const slot = (m && m.slot) || (rec && rec.slot) || '';
    const champ = ownerChamp || '';

    if (kind === 'cv' || pin === 'cv') return 'cv';
    if (kind === 'ticket' || pin === 'ticket' || champ === 'ticket') return 'ticket';
    if (pin === 'exhibit' || champ === 'lex') return 'exhibit';
    if (pin === 'flag' || champ === 'mod') return 'flag';
    if (pin === 'block' || (slot === 'w' && (!champ || champ === 'lint'))) return 'block';
    if (pin === 'suggest' || (slot === 'e' && (!champ || champ === 'lint'))) return 'suggest';
    if (pin === 'nit' || (slot === 'q' && (!champ || champ === 'lint'))) return 'nit';
    if (slot === 'w') return 'block';
    if (slot === 'e') return 'suggest';
    return 'nit';
  };

  const addPersistentShape = (hs, type, simX, simY, sx, color, alpha, z = 0.08, rot = 0) => {
    if (!sh) return;
    const h = sh.add({ type, x: simX * S, y: simY * S, z, rot, sx, color, alpha, dur: 0, prio: 1 });
    if (h) hs.push(h);
  };

  const killShapes = (hs) => {
    if (sh) {
      for (let i = 0; i < hs.length; i++) {
        if (hs[i]) sh.kill(hs[i]);
      }
    }
    hs.length = 0;
  };

  // ---------- tailored detonation flourishes ----------
  const emitDetonation = (st, by = '') => {
    if (!sh) return;
    const wx = st.wx;
    const wz = st.wz;
    const r = Math.max(1.2, st.radius * 1.55);
    const sub = st.subtype;

    if (sub === 'cv') {
      if (by === 'deny') {
        // Enemy stomped/shredded CV pickup
        sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.56, sx: 1.55, dur: 0.24, color: 0xffe3ea, prio: 1 });
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: r * 1.05, dur: 0.36, color: 0xff3b5c, prio: 1 });
        sh.add({ type: SH.STREAK, x: wx, y: wz, z: 0.54, rot: 0.785, sx: r * 0.70, sz: 0.16, dur: 0.32, color: 0xe0447c, prio: 1 });
        sh.add({ type: SH.STREAK, x: wx, y: wz, z: 0.55, rot: -0.785, sx: r * 0.70, sz: 0.16, dur: 0.32, color: 0xe0447c, prio: 1 });
        sh.add({ type: SH.BLOT, x: wx, y: wz, z: 0.09, sx: r * 0.58, dur: 0.38, color: 0xff5e7e, alpha: 0.78, prio: 1 });
      } else {
        // Recruiter collected CV pickup (heal + CDR emerald-gold flourish)
        sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.58, sx: 1.65, dur: 0.26, color: 0xfff8cc, prio: 1 });
        sh.add({ type: SH.PLUS, x: wx, y: wz, z: 0.24, sx: r * 0.84, dur: 0.38, color: 0x52e07a, prio: 1 });
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: r * 1.12, dur: 0.40, color: 0x38e4ff, prio: 1 });
        sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.18, sx: r * 0.94, dur: 0.36, color: 0xffd23f, prio: 1 });
      }
      return;
    }

    if (sub === 'nit') {
      sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.55, sx: 1.55, dur: 0.24, color: 0xfff0f0, prio: 1 });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: r, dur: 0.36, color: 0xff5e62, prio: 1 });
      sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.16, sx: r * 0.92, dur: 0.30, color: 0xff8787, prio: 1 });
      sh.add({ type: SH.BLOT, x: wx, y: wz, z: 0.09, sx: r * 0.65, dur: 0.42, color: 0xff4b55, alpha: 0.85, prio: 1 });
    } else if (sub === 'block') {
      sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.65, sx: 1.9, dur: 0.28, color: 0xffffff, prio: 1 });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: r * 1.15, dur: 0.42, color: 0xd62828, prio: 1 });
      sh.add({ type: SH.STREAK, x: wx, y: wz, z: 0.55, rot: 0.785, sx: r * 0.75, sz: 0.20, dur: 0.36, color: 0xff4d4d, prio: 1 });
      sh.add({ type: SH.STREAK, x: wx, y: wz, z: 0.56, rot: -0.785, sx: r * 0.75, sz: 0.20, dur: 0.36, color: 0xff4d4d, prio: 1 });
    } else if (sub === 'suggest') {
      sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.55, sx: 1.65, dur: 0.26, color: 0xe6fff5, prio: 1 });
      sh.add({ type: SH.PLUS, x: wx, y: wz, z: 0.20, sx: r * 0.88, dur: 0.40, color: 0x55efc4, prio: 1 });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: r * 1.10, dur: 0.42, color: 0x39e6a8, prio: 1 });
      sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.14, sx: r * 0.78, dur: 0.36, color: 0x7dffce, prio: 1 });
    } else if (sub === 'exhibit') {
      sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.60, sx: 1.80, dur: 0.28, color: 0xfff3bf, prio: 1 });
      sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.18, sx: r * 1.05, dur: 0.38, color: 0xffdc73, prio: 1 });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: r * 1.05, dur: 0.40, color: 0xc92a2a, prio: 1 });
      sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.15, sx: r * 0.82, dur: 0.36, color: 0xf0c24b, prio: 1 });
    } else if (sub === 'flag') {
      sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.65, sx: 1.70, dur: 0.26, color: 0xffe3e6, prio: 1 });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: r * 1.08, dur: 0.38, color: 0xe0243a, prio: 1 });
      sh.add({ type: SH.CHEVRON, x: wx, y: wz, z: 0.18, rot: 0, sx: r * 0.72, dur: 0.34, color: 0xff6b81, prio: 1 });
      sh.add({ type: SH.CHEVRON, x: wx, y: wz, z: 0.18, rot: 2.094, sx: r * 0.72, dur: 0.34, color: 0xff6b81, prio: 1 });
      sh.add({ type: SH.CHEVRON, x: wx, y: wz, z: 0.18, rot: 4.188, sx: r * 0.72, dur: 0.34, color: 0xff6b81, prio: 1 });
    } else if (sub === 'ticket') {
      sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.65, sx: 1.85, dur: 0.28, color: 0xe6fcff, prio: 1 });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: r * 1.12, dur: 0.40, color: 0x38d9f5, prio: 1 });
      sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.18, sx: r * 0.96, dur: 0.36, color: 0xffca3a, prio: 1 });
      sh.add({ type: SH.PLUS, x: wx, y: wz, z: 0.22, sx: r * 0.72, dur: 0.34, color: 0x74e8ff, prio: 1 });
    }
  };

  // ---------- public API ----------
  function supports(kind) {
    return SUPPORTED_KINDS.has(kind);
  }

  function build(rec, m, ownerChamp) {
    if (disposed || !rec || !m) return false;
    const subtype = resolveSubtype(rec, m, ownerChamp);
    const cfg = SUBTYPE_CFG[subtype];
    const group = pools[subtype].get();
    const st = group.userData;

    const wx = m.x * S;
    const wz = m.y * S;
    const gy = gyAt(wx, wz);
    const radius = Math.max(0.35, (rec.r || m.r || 70) * S);

    rec.col = cfg.color;
    group.position.set(wx, gy, wz);
    group.visible = true;

    // Reset transforms & materials
    st.m1.scale.set(1, 1, 1);
    st.m2.scale.set(1, 1, 1);
    st.m1.rotation.set(subtype === 'cv' ? -0.24 : 0, 0, subtype === 'nit' ? 0.18 : 0);
    st.m2.rotation.set(0, 0, 0);
    if (subtype === 'nit') st.m1.position.set(0, 0.12, 0);
    else if (subtype === 'block') st.m2.position.set(0, 0.64, 0);
    else if (subtype === 'suggest') st.m1.position.set(0, 0.56, 0);
    else if (subtype === 'flag') st.m2.position.set(0, 0.72, 0);
    else if (subtype === 'ticket') {
      st.m1.position.set(0, 0.44, 0);
      st.m2.position.set(0, 0.90, 0);
    } else if (subtype === 'cv') {
      st.m1.position.set(0, 0.50, 0);
    }

    applyMeshVisual(st.slot1.active, 1.0, cfg.baseEmissive1);
    applyMeshVisual(st.slot2.active, 1.0, cfg.baseEmissive2);

    st.rec = rec;
    st.wx = wx;
    st.wz = wz;
    st.gy = gy;
    st.radius = radius;
    st.phase = (rec.born || 0) * 3.17 + (m.x * 0.013 + m.y * 0.017);
    st.teleColor = cfg.teleColor;
    st.hidden = false;
    st.released = false;
    killShapes(st.hs);

    if (tg) {
      rec.tid = 'o:' + m.oid;
      const rel = typeof relationOf === 'function' ? relationOf(rec.sid, rec.team) : undefined;
      tg.tele({ x: m.x, y: m.y, mode: 1, a: radius, ext: radius * 1.1, color: cfg.teleColor, life: rec.life, tid: rec.tid, relation: rel, teamRelation: rel });
    }

    if (subtype === 'nit') {
      addPersistentShape(st.hs, SH.RING, m.x, m.y, Math.max(0.42, radius * 0.58), 0xff6b6b, 0.72, 0.07);
      addPersistentShape(st.hs, SH.BLOT, m.x, m.y, 0.34, 0xff4b55, 0.42, 0.06);
    } else if (subtype === 'block') {
      addPersistentShape(st.hs, SH.RING, m.x, m.y, Math.max(0.55, radius * 0.78), 0xd63031, 0.78, 0.08);
      addPersistentShape(st.hs, SH.HEX, m.x, m.y, Math.max(0.42, radius * 0.54), 0xff5252, 0.50, 0.07);
    } else if (subtype === 'suggest') {
      addPersistentShape(st.hs, SH.PLUS, m.x, m.y, Math.max(0.45, radius * 0.58), 0x55efc4, 0.78, 0.09);
      addPersistentShape(st.hs, SH.RING, m.x, m.y, Math.max(0.52, radius * 0.72), 0x39e6a8, 0.68, 0.07);
    } else if (subtype === 'exhibit') {
      addPersistentShape(st.hs, SH.HEX, m.x, m.y, Math.max(0.52, radius * 0.74), 0xf0c24b, 0.74, 0.08);
      addPersistentShape(st.hs, SH.RING, m.x, m.y, Math.max(0.44, radius * 0.56), 0xffdc73, 0.60, 0.07);
    } else if (subtype === 'flag') {
      addPersistentShape(st.hs, SH.RING, m.x, m.y, Math.max(0.50, radius * 0.72), 0xe83b4a, 0.76, 0.08);
      addPersistentShape(st.hs, SH.CHEVRON, m.x, m.y, 0.46, 0xff7675, 0.55, 0.09);
    } else if (subtype === 'ticket') {
      addPersistentShape(st.hs, SH.RING, m.x, m.y, Math.max(0.55, radius * 0.80), 0x38d9f5, 0.80, 0.08);
      addPersistentShape(st.hs, SH.HEX, m.x, m.y, Math.max(0.40, radius * 0.56), 0xffca3a, 0.64, 0.07);
    } else if (subtype === 'cv') {
      const teamRingCol = rec.team === 'red' ? 0xff7aa2 : 0x38e4ff;
      addPersistentShape(st.hs, SH.RING, m.x, m.y, Math.max(0.46, radius * 0.68), teamRingCol, 0.80, 0.08);
      addPersistentShape(st.hs, SH.HEX, m.x, m.y, Math.max(0.36, radius * 0.50), 0xffd23f, 0.60, 0.07);
    }

    rec._tp = st;
    return true;
  }

  function update(rec, dt, time, k, pulse, allyStealthed) {
    const st = rec && rec._tp;
    if (!st || st.released || st.hidden) return;

    const ph = st.phase;
    const cfg = st.cfg;
    const sub = st.subtype;
    const m1 = st.m1;
    const m2 = st.m2;

    let alpha;
    let emBoost = 0;
    if (allyStealthed) {
      const wave = Math.sin(time * 7.5 + ph);
      alpha = Math.min(0.66, Math.max(0.28, k * (0.86 + 0.24 * wave)));
      emBoost = 0.24 + 0.18 * wave;
    } else {
      alpha = k < 0.99 ? Math.max(0.02, k) : 1.0;
    }

    const pulseEm = (pulse - 0.75) * 0.9;
    applyMeshVisual(st.slot1.active, alpha, Math.max(0, cfg.baseEmissive1 + pulseEm * 0.45 + emBoost));
    applyMeshVisual(st.slot2.active, alpha, Math.max(0, cfg.baseEmissive2 + pulseEm * 0.85 + emBoost));

    if (sub === 'nit') {
      m1.position.y = 0.12 + Math.sin(time * 3.4 + ph) * 0.055;
      m1.rotation.y = time * 1.45 + ph;
      m1.rotation.z = 0.18;
      m2.rotation.y = -time * 0.48;
      const rs = 1.0 + 0.045 * Math.sin(time * 4.6 + ph);
      m2.scale.set(rs, 1.0, rs);
    } else if (sub === 'block') {
      m2.rotation.y = time * 0.55 + Math.sin(time * 1.8 + ph) * 0.42;
      const ss = 1.0 + 0.045 * Math.sin(time * 7.0 + ph);
      m2.scale.set(ss, ss, ss);
    } else if (sub === 'suggest') {
      m1.position.y = 0.56 + Math.sin(time * 2.8 + ph) * 0.068;
      m1.rotation.y = time * 1.32 + ph;
      m2.rotation.y = -time * 0.88 + ph;
      const rs = 1.0 + 0.05 * Math.sin(time * 4.2 + ph);
      m2.scale.set(rs, 1.0, rs);
    } else if (sub === 'exhibit') {
      m1.rotation.y = Math.sin(time * 0.9 + ph) * 0.26;
      m1.scale.set(1.0, 1.0 + 0.028 * Math.sin(time * 3.2 + ph), 1.0);
      m2.rotation.y = time * 0.98 + ph;
    } else if (sub === 'flag') {
      m2.rotation.y = Math.sin(time * 3.1 + ph) * 0.28 + Math.sin(time * 5.7 + ph) * 0.08;
      m2.rotation.z = Math.sin(time * 4.4 + ph) * 0.055;
    } else if (sub === 'ticket') {
      m1.position.y = 0.44 + Math.sin(time * 2.7 + ph) * 0.062;
      m1.rotation.y = time * 0.78 + ph;
      m2.position.y = 0.90 + Math.sin(time * 2.7 + ph + 0.65) * 0.075;
      m2.rotation.y = -time * 2.65 + ph;
    } else if (sub === 'cv') {
      m1.position.y = 0.50 + Math.sin(time * 3.2 + ph) * 0.068;
      m1.rotation.y = time * 1.15 + ph;
      m1.rotation.x = -0.24;
      m2.rotation.y = -time * 1.35 + ph;
      const rs = 1.0 + 0.05 * Math.sin(time * 4.4 + ph);
      m2.scale.set(rs, 1.0, rs);
    }

    const hs = st.hs;
    const hAlpha = allyStealthed ? alpha * 0.85 : k * pulse;
    for (let i = 0; i < hs.length; i++) {
      const h = hs[i];
      if (!h) continue;
      h.a = i === 0 ? hAlpha * 0.78 : hAlpha * 0.55;
      if (h.type === SH.HEX) h.rot = time * (i ? -0.9 : 0.9) + ph;
      else if (h.type === SH.PLUS) h.rot = time * 0.65 + ph;
      else if (h.type === SH.CHEVRON) h.rot = time * 1.25 + ph;
    }
  }

  function setStealthHidden(rec, hidden) {
    const st = rec && rec._tp;
    if (!st || st.released) return;
    const hide = Boolean(hidden);
    st.hidden = hide;
    st.group.visible = !hide;

    if (hide) {
      if (rec.tid) {
        if (tg) tg.end(rec.tid);
        rec.tid = null;
      }
      const hs = st.hs;
      for (let i = 0; i < hs.length; i++) {
        if (hs[i]) hs[i].a = 0;
      }
    } else if (!rec.tid && tg && rec.left > 0.1) {
      rec.tid = 'o:' + rec.oid;
      const rel = typeof relationOf === 'function' ? relationOf(rec.sid, rec.team) : undefined;
      tg.tele({ x: rec.x, y: rec.y, mode: 1, a: st.radius, ext: st.radius * 1.1, color: st.teleColor, life: rec.left, tid: rec.tid, relation: rel, teamRelation: rel });
    }
  }

  function release(rec, boom, by = '') {
    const st = rec && rec._tp;
    if (!st || st.released) return;
    st.released = true;

    const triggerBurst = boom || (st.subtype === 'cv' && (by === 'take' || by === 'deny'));
    if (triggerBurst) emitDetonation(st, by);
    killShapes(st.hs);
    if (rec.tid) {
      if (tg) tg.end(rec.tid);
      rec.tid = null;
    }
    pools[st.subtype].put(st.group);
    st.rec = null;
    rec._tp = null;
  }

  function setLite(flag) {
    const nextLite = Boolean(flag);
    if (nextLite === lite || disposed) return;
    lite = nextLite;
    for (let i = 0; i < allGroups.length; i++) {
      const st = allGroups[i].userData;
      syncSlotLite(st.m1, st.slot1, lite);
      syncSlotLite(st.m2, st.slot2, lite);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < allGroups.length; i++) {
      const g = allGroups[i];
      const st = g.userData;
      if (!st.released) {
        killShapes(st.hs);
        if (st.rec) {
          if (st.rec.tid && tg) tg.end(st.rec.tid);
          st.rec.tid = null;
          st.rec._tp = null;
        }
        st.rec = null;
        st.released = true;
      }
      root.remove(g);
    }
    allGroups.length = 0;

    pools.nit.free.length = 0;
    pools.block.free.length = 0;
    pools.suggest.free.length = 0;
    pools.exhibit.free.length = 0;
    pools.flag.free.length = 0;
    pools.ticket.free.length = 0;
    pools.cv.free.length = 0;

    if (ownCache) resCache.dispose();
  }

  function prepareWarmup() {
    if (disposed) return () => {};
    const staged = [];
    for (const k in pools) {
      const p = pools[k];
      const g = p.get();
      g.position.set(0, -1000, 0);
      g.visible = true;
      staged.push([p, g]);
    }
    return () => {
      for (let i = 0; i < staged.length; i++) {
        const [p, g] = staged[i];
        g.position.set(0, 0, 0);
        p.put(g);
      }
    };
  }

  return { supports, build, update, setStealthHidden, release, prepareWarmup, setLite, dispose };
}
