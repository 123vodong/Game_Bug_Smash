// world/walls.js - stepped tech-campus architectural partition & server-core walls,
// brushed-metal coping strips, grounded AO contact skirts, sub-threshold status trims,
// 3-gate base security ramparts, and Story Mode partitions with animated doors.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EPIC_SPOTS, FOUNTAIN, MAP_W, MAP_H } from '../../../shared/moba/map.js';
import { S } from './ground.js';
import { injectWorldFogOfWar } from './vision.js';

const WALL_STYLE = {
  partition: { h: 0.90, storyH: 0.66, col: 0x354352, hi: 0x4c5d70, metal: 0x7c8e9e, led: 0x4ea6c9 },
  cubicles:  { h: 0.82, storyH: 0.58, col: 0x304248, hi: 0x465d65, metal: 0x73888f, led: 0x4ea877 },
  glass:     { h: 0.96, storyH: 0.62, col: 0x2c444f, hi: 0x3f6573, metal: 0x7a96a3, led: 0x3ca8b8 },
  shelf:     { h: 0.86, storyH: 0.54, col: 0x3b3a3e, hi: 0x525158, metal: 0x857f78, led: 0xb88b43 },
  plant:     { h: 0.50, storyH: 0.48, col: 0x2f4d3b, hi: 0x3d664c, metal: 0x67757d, led: 0x4ea877 },
  cooler:    { h: 0.60, storyH: 0.56, col: 0x45606b, hi: 0x5d7e8c, metal: 0x8a9aa6, led: 0x3ca8b8 },
  pillar:    { h: 1.02, storyH: 0.88, col: 0x46515c, hi: 0x62707d, metal: 0x8b99a6, led: 0x8094a8 },
};
const DOOR_COL = { lockin: 0xff5e5e, keycard: 0x39c2ff, boss: 0xffd23f, auto: 0x9fdcff };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Deterministic procedural concrete/panel diffuse + normal textures and linear AO skirt alpha texture. */
function makeWallTextures(aniso, lite) {
  const size = lite ? 128 : 256;
  const rng = mulberry32(0x41524348);
  const diff = new Uint8Array(size * size * 4);
  const hmap = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const seamY = (y % (size >> 2) === 0) || (y % (size >> 2) === 1);
    const band = Math.sin(v * Math.PI * 8) * 0.04;
    for (let x = 0; x < size; x++) {
      const seamX = (x % (size >> 1) === 0);
      const grain = (rng() - 0.5) * 0.09;
      const streak = Math.sin((x / size) * Math.PI * 16 + v * 1.5) * 0.025;
      let h = 0.62 + band + grain + streak;
      if (seamY) h -= 0.24;
      if (seamX) h -= 0.14;
      h = clamp(h, 0.12, 0.96);
      const idx = y * size + x;
      hmap[idx] = h;
      const lum = Math.round(clamp(0.76 + (h - 0.6) * 0.42, 0.55, 0.96) * 255);
      const o = idx * 4;
      diff[o] = lum;
      diff[o + 1] = lum;
      diff[o + 2] = Math.min(255, lum + 3);
      diff[o + 3] = 255;
    }
  }

  const diffTex = new THREE.DataTexture(diff, size, size, THREE.RGBAFormat);
  diffTex.colorSpace = THREE.SRGBColorSpace;
  diffTex.wrapS = diffTex.wrapT = THREE.RepeatWrapping;
  diffTex.anisotropy = aniso;
  diffTex.generateMipmaps = true;
  diffTex.minFilter = THREE.LinearMipmapLinearFilter;
  diffTex.magFilter = THREE.LinearFilter;
  diffTex.needsUpdate = true;

  let normTex = null;
  if (!lite) {
    const norm = new Uint8Array(size * size * 4);
    const strength = 2.4;
    for (let y = 0; y < size; y++) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;
        const dx = (hmap[y * size + xp] - hmap[y * size + xm]) * strength;
        const dy = (hmap[yp * size + x] - hmap[ym * size + x]) * strength;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const o = (y * size + x) * 4;
        norm[o] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        norm[o + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        norm[o + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        norm[o + 3] = 255;
      }
    }
    normTex = new THREE.DataTexture(norm, size, size, THREE.RGBAFormat);
    normTex.wrapS = normTex.wrapT = THREE.RepeatWrapping;
    normTex.anisotropy = aniso;
    normTex.generateMipmaps = true;
    normTex.minFilter = THREE.LinearMipmapLinearFilter;
    normTex.magFilter = THREE.LinearFilter;
    normTex.needsUpdate = true;
  }

  // 1x32 smooth ground-contact AO gradient (v=0 at wall foot -> alpha 0.56, v=1 at apron edge -> alpha 0.0)
  const aoH = 32;
  const aoBuf = new Uint8Array(aoH * 4);
  for (let y = 0; y < aoH; y++) {
    const t = y / (aoH - 1);
    const a = Math.round(Math.pow(1 - t, 1.85) * 0.56 * 255);
    const o = y * 4;
    aoBuf[o] = a;
    aoBuf[o + 1] = a;
    aoBuf[o + 2] = a;
    aoBuf[o + 3] = 255;
  }
  const aoAlphaTex = new THREE.DataTexture(aoBuf, 1, aoH, THREE.RGBAFormat);
  aoAlphaTex.wrapS = THREE.ClampToEdgeWrapping;
  aoAlphaTex.wrapT = THREE.ClampToEdgeWrapping;
  aoAlphaTex.minFilter = THREE.LinearFilter;
  aoAlphaTex.magFilter = THREE.LinearFilter;
  aoAlphaTex.needsUpdate = true;

  return { diffTex, normTex, aoAlphaTex };
}

/** Biome color tint resolver for 5v5 coordinates (wx, wz in scene units). */
function biomeTint(wx, wz, baseWall) {
  // Blue Tech Campus (SW: high z, low x) vs Red Legacy Wing (NE: high x, low z) vs Server Jungle
  const diag = (wz - wx) / 28; // +1 toward Blue SW, -1 toward Red NE
  const isBlue = diag > 0.24;
  const isRed = diag < -0.24;
  if (baseWall) {
    return isBlue
      ? { plinth: 0x1d2733, body: 0x2f4054, bodyHi: 0x455d78, metal: 0x7b93ab, led: 0x3596e0 }
      : { plinth: 0x291f26, body: 0x43333d, bodyHi: 0x5c4654, metal: 0x8f7c85, led: 0xd94c5b };
  }
  if (isBlue) {
    return { plinth: 0x1b232e, body: 0x2a3847, bodyHi: 0x3d5166, metal: 0x6f8499, led: 0x3393d4 };
  }
  if (isRed) {
    return { plinth: 0x251d23, body: 0x382d35, bodyHi: 0x4d3f4a, metal: 0x7e6e78, led: 0xc96c44 };
  }
  return { plinth: 0x181f26, body: 0x27313d, bodyHi: 0x384654, metal: 0x6c7a87, led: 0x48a169 };
}

/** Ensure non-indexed BufferGeometry with consistent attributes (position, normal, [uv], color). */
function prepGeo(geo, keepUv) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!keepUv && g.attributes.uv) g.deleteAttribute('uv');
  if (keepUv && !g.attributes.uv) {
    const n = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  return g;
}

/** Apply vertical-AO-baked vertex color gradient to a geometry. */
function applyVerticalAO(geo, lowHex, highHex, yMin, yMax, aoStrength = 0.42) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const n = pos.count;
  const cols = new Float32Array(n * 3);
  const cLow = new THREE.Color(lowHex);
  const cHigh = new THREE.Color(highHex != null ? highHex : lowHex);
  const tmp = new THREE.Color();
  const span = Math.max(0.01, yMax - yMin);

  for (let i = 0; i < n; i++) {
    const y = pos.getY(i);
    const t = clamp((y - yMin) / span, 0, 1);
    const floorAO = 1 - aoStrength * (1 - smoothstep(0.0, 0.24, y));
    let shade = floorAO;
    if (norm) {
      const ny = norm.getY(i);
      const nx = norm.getX(i);
      const nz = norm.getZ(i);
      const sun = clamp(nx * -0.35 + ny * 0.80 + nz * 0.28, -0.3, 1.0);
      shade *= 0.84 + sun * 0.22;
    }
    tmp.copy(cLow).lerp(cHigh, t).multiplyScalar(shade);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

/** Sub-threshold unlit status LED vertex color (strictly < 0.80 linear to avoid bloom halo). */
function applyLedColor(geo, hex, intensity = 0.72) {
  const c = new THREE.Color(hex).multiplyScalar(clamp(intensity, 0.2, 0.78));
  const n = geo.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

/** Build a normalized polygon ring in scene coords (CW in XZ so outward normal = (+dz, -dx)). */
function normalizePolyRing(rawPts) {
  const ring = [];
  for (let i = 0; i < rawPts.length; i++) {
    const x = rawPts[i][0] * S;
    const z = rawPts[i][1] * S;
    const prev = ring[ring.length - 1];
    if (!prev || Math.hypot(x - prev[0], z - prev[1]) > 0.02) ring.push([x, z]);
  }
  if (ring.length > 2 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) <= 0.02) {
    ring.pop();
  }
  if (ring.length < 3) return null;
  let area2 = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  if (area2 < 0) ring.reverse();

  // Compute clamped outward miter vectors and safe local inset limits
  const n = ring.length;
  const normals = new Array(n);
  const edgeLens = new Float32Array(n);
  const edgeN = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1e-4;
    edgeLens[i] = len;
    edgeN[i] = [dz / len, -dx / len];
  }
  const maxSafeInset = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const prevN = edgeN[(i - 1 + n) % n];
    const nextN = edgeN[i];
    let mx = prevN[0] + nextN[0];
    let mz = prevN[1] + nextN[1];
    const ml = Math.hypot(mx, mz);
    if (ml < 1e-4) {
      mx = nextN[0]; mz = nextN[1];
    } else {
      mx /= ml; mz /= ml;
      const cosHalf = clamp(mx * nextN[0] + mz * nextN[1], 0.55, 1.0);
      const scale = Math.min(1.32, 1 / cosHalf);
      mx *= scale; mz *= scale;
    }
    normals[i] = [mx, mz];
    const minAdj = Math.min(edgeLens[(i - 1 + n) % n], edgeLens[i]);
    maxSafeInset[i] = Math.min(0.09, minAdj * 0.28);
  }
  return { ring, normals, edgeLens, edgeN, maxSafeInset };
}

/** Offset ring vertices along outward normals (negative offset = inset, clamped safely). */
function offsetRing(polyData, off) {
  const { ring, normals, maxSafeInset } = polyData;
  const out = new Array(ring.length);
  for (let i = 0; i < ring.length; i++) {
    const clampedOff = off < 0 ? Math.max(off, -maxSafeInset[i]) : off;
    out[i] = [ring[i][0] + normals[i][0] * clampedOff, ring[i][1] + normals[i][1] * clampedOff];
  }
  return out;
}

/** Emit an architectural ribbon band between two horizontal rings (lower -> upper). */
function emitRibbon(pos, norm, uv, col, r0, y0, r1, y1, c0, c1, ao0, ao1, tileScale = 0.55) {
  const n = r0.length;
  let uAcc = 0;
  const v0 = y0 * tileScale;
  const v1 = y1 * tileScale;
  const tmp0 = new THREE.Color();
  const tmp1 = new THREE.Color();

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a0x = r0[i][0], a0z = r0[i][1];
    const b0x = r0[j][0], b0z = r0[j][1];
    const a1x = r1[i][0], a1z = r1[i][1];
    const b1x = r1[j][0], b1z = r1[j][1];

    const segLen = Math.hypot(b0x - a0x, b0z - a0z);
    const u0 = uAcc * tileScale;
    uAcc += segLen;
    const u1 = uAcc * tileScale;

    // Outward face normal via (a1 - a0) x (b0 - a0)
    const e1x = a1x - a0x, e1y = y1 - y0, e1z = a1z - a0z;
    const e2x = b0x - a0x, e2y = 0, e2z = b0z - a0z;
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;

    const sun = clamp(nx * -0.35 + ny * 0.80 + nz * 0.28, -0.25, 1.0);
    const shade = 0.82 + sun * 0.24;
    tmp0.copy(c0).multiplyScalar(ao0 * shade);
    tmp1.copy(c1).multiplyScalar(ao1 * shade);

    // Tri 1: a0, a1, b1  |  Tri 2: a0, b1, b0
    pos.push(
      a0x, y0, a0z,  a1x, y1, a1z,  b1x, y1, b1z,
      a0x, y0, a0z,  b1x, y1, b1z,  b0x, y0, b0z,
    );
    for (let k = 0; k < 6; k++) norm.push(nx, ny, nz);
    uv.push(
      u0, v0,  u0, v1,  u1, v1,
      u0, v0,  u1, v1,  u1, v0,
    );
    col.push(
      tmp0.r, tmp0.g, tmp0.b,  tmp1.r, tmp1.g, tmp1.b,  tmp1.r, tmp1.g, tmp1.b,
      tmp0.r, tmp0.g, tmp0.b,  tmp1.r, tmp1.g, tmp1.b,  tmp0.r, tmp0.g, tmp0.b,
    );
  }
}

/** Emit a flat upward-facing triangulated cap over a 2D ring. */
function emitCap(pos, norm, uv, col, ring, y, colorHex, tileScale = 0.45) {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  if (!tris.length) return;
  const c = new THREE.Color(colorHex);
  for (let i = 0; i < tris.length; i++) {
    const [i0, i1, i2] = tris[i];
    const p0 = ring[i0];
    let p1 = ring[i1], p2 = ring[i2];
    // Guarantee upward (+Y) normal: crossY = (p1.z - p0.z)*(p2.x - p0.x) - (p1.x - p0.x)*(p2.z - p0.z) > 0
    const crossY = (p1[1] - p0[1]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[1] - p0[1]);
    if (crossY < 0) { const t = p1; p1 = p2; p2 = t; }
    pos.push(p0[0], y, p0[1], p1[0], y, p1[1], p2[0], y, p2[1]);
    norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uv.push(p0[0] * tileScale, p0[1] * tileScale, p1[0] * tileScale, p1[1] * tileScale, p2[0] * tileScale, p2[1] * tileScale);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);
  }
}

/** Emit a flat floor-hugging AO contact skirt around a polygon ring (v=0 inner dark -> v=1 outer transparent). */
function emitAoSkirt(pos, norm, uv, polyData, outerExpand = 0.19) {
  const inner = offsetRing(polyData, -0.02);
  const outer = offsetRing(polyData, outerExpand);
  const n = inner.length;
  const y = 0.005;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ai = inner[i], bi = inner[j];
    const ao = outer[i], bo = outer[j];
    // Upward facing (+Y): inner->outer goes outward; for CW ring, (bi - ai) x (ao - ai) = +Y
    pos.push(
      ai[0], y, ai[1],  bi[0], y, bi[1],  bo[0], y, bo[1],
      ai[0], y, ai[1],  bo[0], y, bo[1],  ao[0], y, ao[1],
    );
    norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    uv.push(0, 0,  1, 0,  1, 1,  0, 0,  1, 1,  0, 1);
  }
}

/** Pack raw attribute arrays into a BufferGeometry. */
function packBuffers(pos, norm, uv, col) {
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  if (uv && uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col && col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Helper to add a UV-tiled, AO-colored box to a geometry bucket. */
function pushBox(bucket, w, h, d, x, y, z, yaw, lowHex, highHex, keepUv = true, aoStrength = 0.35) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (keepUv && g.attributes.uv) {
    const uv = g.attributes.uv;
    const sx = Math.max(w, d) * 0.5;
    const sy = h * 0.5;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
  }
  g.rotateY(yaw);
  g.translate(x, y, z);
  const pg = prepGeo(g, keepUv);
  applyVerticalAO(pg, lowHex, highHex != null ? highHex : lowHex, y - h * 0.5, y + h * 0.5, aoStrength);
  bucket.push(pg);
}

/** Helper to add an AO-colored cylinder/pillar to a geometry bucket. */
function pushCyl(bucket, rt, rb, h, segs, x, y, z, yaw, lowHex, highHex, keepUv = true, aoStrength = 0.35) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  g.rotateY(yaw);
  g.translate(x, y, z);
  const pg = prepGeo(g, keepUv);
  applyVerticalAO(pg, lowHex, highHex != null ? highHex : lowHex, y - h * 0.5, y + h * 0.5, aoStrength);
  bucket.push(pg);
}

/** Helper to add a sub-threshold status LED bar to the LED bucket (strictly < 0.80 linear). */
function pushLedBox(bucket, w, h, d, x, y, z, yaw, hex, intensity = 0.72) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateY(yaw);
  g.translate(x, y, z);
  const pg = prepGeo(g, false);
  applyLedColor(pg, hex, intensity);
  bucket.push(pg);
}

/** Add a stepped architectural polygon divider (plinth + server body + brushed coping + corner stanchions + recessed LED trim). */
function buildTechPolyWall(w, st, lite, bodyArrs, metalArrs, aoArrs, metalGeoList, ledGeoList) {
  const pd = normalizePolyRing(w.pts);
  if (!pd) return;

  // Compute polygon centroid for biome tint
  let cx = 0, cz = 0;
  for (const p of pd.ring) { cx += p[0]; cz += p[1]; }
  cx /= pd.ring.length; cz /= pd.ring.length;
  const bt = biomeTint(cx, cz, !!w.baseWall);

  // Height calibrated to Art Direction 5.1 (base ramparts 0.72, jungle partitions 0.80-0.96)
  const h = w.baseWall ? 0.74 : st.h;
  const cPlinth = new THREE.Color(bt.plinth);
  const cBody = new THREE.Color(bt.body).lerp(new THREE.Color(st.col), w.baseWall ? 0.15 : 0.35);
  const cBodyHi = new THREE.Color(bt.bodyHi).lerp(new THREE.Color(st.hi), w.baseWall ? 0.15 : 0.35);
  const cRecess = cPlinth.clone().multiplyScalar(0.85);
  const cMetalLow = new THREE.Color(bt.metal).multiplyScalar(0.76);
  const cMetalHi = new THREE.Color(bt.metal).lerp(new THREE.Color(0xc5d3de), 0.25);

  const rBase = pd.ring;
  const rBody = offsetRing(pd, -0.042);
  const rRecess = offsetRing(pd, -0.062);
  const rCopingOut = offsetRing(pd, -0.012);
  const rCopingTop = offsetRing(pd, -0.052);
  const rRoof = offsetRing(pd, -0.075);

  // Tier 0: Grounded AO contact skirt
  emitAoSkirt(aoArrs.pos, aoArrs.norm, aoArrs.uv, pd, w.baseWall ? 0.16 : 0.19);

  // Tier 1: Concrete/slate grounded plinth (0.00 -> 0.15) + 45 deg chamfer (0.15 -> 0.19)
  emitRibbon(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col, rBase, 0.0, rBase, 0.15, cPlinth, cPlinth, 0.56, 0.84);
  emitRibbon(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col, rBase, 0.15, rBody, 0.19, cPlinth, cBody, 0.84, 0.94);

  // Tier 2: Stepped partition / server-core strata body (0.19 -> h - 0.10)
  const yTopBody = h - 0.10;
  if (lite) {
    emitRibbon(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col, rBody, 0.19, rBody, yTopBody, cBody, cBodyHi, 0.90, 1.0);
  } else {
    const yBand0 = 0.19 + (yTopBody - 0.19) * 0.42;
    const yBand1 = 0.19 + (yTopBody - 0.19) * 0.64;
    const bandColor = w.look === 'glass' ? new THREE.Color(0x274d59) : cRecess;
    emitRibbon(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col, rBody, 0.19, rBody, yBand0, cBody, cBody, 0.90, 0.96);
    emitRibbon(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col, rBody, yBand0, rRecess, yBand0 + 0.02, cBody, bandColor, 0.90, 0.82);
    emitRibbon(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col, rRecess, yBand0 + 0.02, rRecess, yBand1, bandColor, bandColor, 0.84, 0.92);
    emitRibbon(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col, rRecess, yBand1, rBody, yBand1 + 0.02, bandColor, cBodyHi, 0.92, 0.98);
    emitRibbon(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col, rBody, yBand1 + 0.02, rBody, yTopBody, cBodyHi, cBodyHi, 0.96, 1.0);
  }

  // Tier 3: Brushed metallic top coping strip (overhang lip + top bevel) + inner recessed slate deck
  const targetMetal = lite ? bodyArrs : metalArrs;
  emitRibbon(targetMetal.pos, targetMetal.norm, targetMetal.uv, targetMetal.col, rBody, yTopBody, rCopingOut, yTopBody + 0.025, cMetalLow, cMetalLow, 0.92, 0.96);
  emitRibbon(targetMetal.pos, targetMetal.norm, targetMetal.uv, targetMetal.col, rCopingOut, yTopBody + 0.025, rCopingOut, h - 0.028, cMetalLow, cMetalHi, 0.96, 1.04);
  emitRibbon(targetMetal.pos, targetMetal.norm, targetMetal.uv, targetMetal.col, rCopingOut, h - 0.028, rCopingTop, h, cMetalHi, cMetalHi, 1.02, 1.08);
  emitRibbon(targetMetal.pos, targetMetal.norm, targetMetal.uv, targetMetal.col, rCopingTop, h, rRoof, h - 0.024, cMetalLow, cPlinth, 0.92, 0.82);

  // Inner roof deck (dark brushed concrete/slate cap)
  const deckHex = cBody.clone().multiplyScalar(0.86).getHex();
  emitCap(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col, rRoof, h - 0.024, deckHex);

  // Corner brushed-metal stanchions & recessed server-status trim strips
  const n = pd.ring.length;
  let distSincePost = 0.9;
  const postSpacing = w.baseWall ? 1.05 : (lite ? 2.4 : 1.45);
  const stanchionTarget = lite ? null : metalGeoList;

  for (let i = 0; i < n; i++) {
    const a = pd.ring[i], b = pd.ring[(i + 1) % n];
    const len = pd.edgeLens[i];
    distSincePost += len;

    // Corner aluminum stanchion at well-spaced perimeter vertices
    if (stanchionTarget && distSincePost >= postSpacing) {
      distSincePost = 0;
      const sx = a[0] + pd.normals[i][0] * -0.02;
      const sz = a[1] + pd.normals[i][1] * -0.02;
      const yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      pushBox(stanchionTarget, 0.09, h + 0.02, 0.09, sx, (h + 0.02) * 0.5, sz, yaw, cMetalLow.getHex(), cMetalHi.getHex(), true, 0.38);
    }

    // Recessed server-status LED trim strip on longer faces (sub-threshold luminance < 0.78)
    if (len >= (w.baseWall ? 0.55 : 0.95) && (w.baseWall ? (i % 2 === 0) : (i % 4 === 0))) {
      const mx = (a[0] + b[0]) * 0.5;
      const mz = (a[1] + b[1]) * 0.5;
      const nx = pd.edgeN[i][0], nz = pd.edgeN[i][1];
      const yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      const stripLen = Math.min(len * 0.62, w.baseWall ? 0.70 : 1.15);
      const stripY = w.baseWall ? (h - 0.14) : (0.19 + (yTopBody - 0.19) * 0.53);
      const off = w.baseWall ? -0.024 : -0.048;
      const ledHex = w.baseWall ? bt.led : (w.look === 'glass' ? 0x38a6ba : bt.led);
      pushLedBox(ledGeoList, stripLen, 0.028, 0.022, mx + nx * off, stripY, mz + nz * off, yaw, ledHex, w.baseWall ? 0.72 : 0.64);
    }
  }

  // Base rampart gate bollards at both ends of curved 3-gate rampart arcs
  if (w.baseWall) {
    const midIdx = Math.floor(n * 0.25);
    const bollardTarget = lite ? null : metalGeoList;
    for (const endIdx of [0, midIdx]) {
      const ep = pd.ring[endIdx];
      if (bollardTarget) {
        pushCyl(bollardTarget, 0.18, 0.24, 0.86, 8, ep[0], 0.43, ep[1], 0, cPlinth.getHex(), cMetalHi.getHex(), true, 0.42);
      }
      pushLedBox(ledGeoList, 0.24, 0.045, 0.24, ep[0], 0.89, ep[1], 0.785, bt.led, 0.74);
    }
  }
}

/** Build 5v5 Open Office tech-campus architectural walls (<= 4 draw calls total). */
function make5v5Walls(world, aniso, lite, visionUniforms = null) {
  const group = new THREE.Group();
  group.name = 'walls-5v5';
  const W = ((world && world.w) || MAP_W) * S;
  const H = ((world && world.h) || MAP_H) * S;

  const { diffTex, normTex, aoAlphaTex } = makeWallTextures(aniso, lite);

  const bodyArrs = { pos: [], norm: [], uv: [], col: [] };
  const metalArrs = { pos: [], norm: [], uv: [], col: [] };
  const aoArrs = { pos: [], norm: [], uv: [] };
  const bodyGeos = [];
  const metalGeos = [];
  const ledGeos = [];

  const metalTarget = lite ? bodyGeos : metalGeos;

  // 1. All authoritative world.walls (poly, seg, rect, circle)
  for (const w of (world && world.walls) || []) {
    const st = WALL_STYLE[w.look] || WALL_STYLE.partition;
    if (w.kind === 'poly' && w.pts && w.pts.length >= 3) {
      buildTechPolyWall(w, st, lite, bodyArrs, metalArrs, aoArrs, metalTarget, ledGeos);
    } else if (w.kind === 'seg') {
      const x1 = w.x1 * S, z1 = w.y1 * S, x2 = w.x2 * S, z2 = w.y2 * S;
      const dx = x2 - x1, dz = z2 - z1;
      const th = Math.max(0.28, (w.w || 40) * S);
      const len = (Math.hypot(dx, dz) || 0.1) + th;
      const yaw = -Math.atan2(dz, dx);
      const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5;
      const bt = biomeTint(mx, mz, false);
      pushBox(bodyGeos, len, 0.16, th, mx, 0.08, mz, yaw, bt.plinth, bt.plinth, true, 0.45);
      pushBox(bodyGeos, len - 0.04, st.h - 0.24, th - 0.05, mx, 0.16 + (st.h - 0.24) * 0.5, mz, yaw, bt.body, bt.bodyHi, true, 0.25);
      pushBox(metalTarget, len, 0.08, th - 0.01, mx, st.h - 0.04, mz, yaw, bt.metal, 0x99aab8, true, 0.15);
    } else if (w.kind === 'rect') {
      const ww = w.w * S, hh = w.h * S;
      const mx = (w.x + w.w * 0.5) * S, mz = (w.y + w.h * 0.5) * S;
      const bt = biomeTint(mx, mz, false);
      pushBox(bodyGeos, ww, st.h - 0.08, hh, mx, (st.h - 0.08) * 0.5, mz, 0, bt.body, bt.bodyHi, true, 0.42);
      pushBox(metalTarget, ww + 0.02, 0.08, hh + 0.02, mx, st.h - 0.04, mz, 0, bt.metal, 0x99aab8, true, 0.15);
    } else if (w.kind === 'circle') {
      const r = w.r * S, cx = w.x * S, cz = w.y * S;
      const bt = biomeTint(cx, cz, false);
      pushCyl(bodyGeos, r * 0.94, r, st.h - 0.08, 10, cx, (st.h - 0.08) * 0.5, cz, 0, bt.body, bt.bodyHi, true, 0.42);
      pushCyl(metalTarget, r * 0.98, r * 0.98, 0.08, 10, cx, st.h - 0.04, cz, 0, bt.metal, 0x99aab8, true, 0.15);
    }
  }

  // 2. Epic cove cooling-manifold terminal markers behind each pit cove
  for (const [key, ep] of Object.entries(EPIC_SPOTS)) {
    const cx = ep.x * S, cz = ep.y * S;
    const isDead = key === 'deadline';
    const backX = cx + (isDead ? 0.95 : -0.95);
    const backZ = cz + (isDead ? -0.95 : 0.95);
    const yaw = isDead ? -Math.PI * 0.25 : Math.PI * 0.75;
    pushBox(bodyGeos, 0.52, 0.16, 0.34, backX, 0.08, backZ, yaw, 0x1b232c, 0x2a3542, true, 0.48);
    pushBox(metalTarget, 0.44, 0.36, 0.26, backX, 0.34, backZ, yaw, 0x4b5b69, 0x7e8f9e, true, 0.25);
    pushLedBox(ledGeos, 0.38, 0.05, 0.28, backX, 0.54, backZ, yaw, isDead ? 0xd94b63 : 0xd4ad42, 0.74);
  }

  // 3. Stepped Fountain Tech-Deck Amphitheaters behind both spawns
  const buildFountainDeck = (team) => {
    const isBlue = team === 'blue';
    const f = FOUNTAIN[team];
    const fx = f.x * S, fz = f.y * S;
    const baseAngle = isBlue ? (3 * Math.PI) / 4 : -Math.PI / 4;
    const lowCol = isBlue ? 0x223040 : 0x33262e;
    const hiCol = isBlue ? 0x3b526b : 0x523c48;
    const metCol = isBlue ? 0x6f87a0 : 0x856f7a;
    const ledCol = isBlue ? 0x3696e0 : 0xd94c5b;
    for (let i = -3; i <= 3; i++) {
      const a = baseAngle + i * 0.24;
      const rx = fx + Math.cos(a) * 3.15, rz = fz + Math.sin(a) * 3.15;
      const yaw = -a + Math.PI * 0.5;
      pushBox(bodyGeos, 0.90, 0.22, 0.52, rx, 0.11, rz, yaw, lowCol, hiCol, true, 0.45);
      pushBox(bodyGeos, 0.80, 0.40, 0.36, rx + Math.cos(a) * 0.26, 0.31, rz + Math.sin(a) * 0.26, yaw, lowCol, hiCol, true, 0.35);
      pushBox(metalTarget, 0.82, 0.06, 0.38, rx + Math.cos(a) * 0.26, 0.54, rz + Math.sin(a) * 0.26, yaw, metCol, 0x9fb0bf, true, 0.15);
      if (i % 2 === 0) {
        pushLedBox(ledGeos, 0.42, 0.032, 0.10, rx + Math.cos(a) * 0.20, 0.58, rz + Math.sin(a) * 0.20, yaw, ledCol, 0.72);
      }
    }
  };
  buildFountainDeck('blue');
  buildFountainDeck('red');

  // 4. Outer Perimeter Campus Retaining Slab & Anodized Security Parapet (with NW & SE corner alcoves)
  const segLen = lite ? 4.8 : 3.0;
  const addEdge = (x0, z0, x1, z1) => {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(2, Math.round(L / segLen));
    const yaw = -Math.atan2(dz, dx), nx = -dz / L, nz = dx / L;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, cx = x0 + dx * t, cz = z0 + dz * t, sl = L / n;
      pushBox(bodyGeos, sl + 0.12, 2.75, 1.25, cx + nx * 0.55, -1.36, cz + nz * 0.55, yaw, 0x1a222b, 0x2c3845, true, 0.20);
      pushBox(bodyGeos, sl + 0.06, 0.24, 0.40, cx, 0.12, cz, yaw, 0x2b3642, 0x3b4959, true, 0.42);
      pushBox(metalTarget, sl + 0.06, 0.06, 0.44, cx, 0.27, cz, yaw, 0x627282, 0x8799ab, true, 0.15);
      if (i % 2 === 0) {
        pushBox(metalTarget, 0.42, 0.40, 0.48, cx, 0.20, cz, yaw, 0x455361, 0x778899, true, 0.35);
        pushLedBox(ledGeos, 0.28, 0.032, 0.10, cx, 0.42, cz, yaw, 0x5c8ab5, 0.58);
      }
    }
  };
  addEdge(3.8, -0.55, W + 0.55, -0.55);
  addEdge(-0.55, 3.8, -0.55, H + 0.55);
  addEdge(-0.55, H + 0.55, W - 3.8, H + 0.55);
  addEdge(W + 0.55, -0.55, W + 0.55, H - 3.8);

  for (const [ax, az, a0, a1] of [[2.6, 2.6, Math.PI, Math.PI * 1.5], [W - 2.6, H - 2.6, 0, Math.PI * 0.5]]) {
    for (let i = 0; i < 6; i++) {
      const a = a0 + (a1 - a0) * ((i + 0.5) / 6);
      const px = ax + Math.cos(a) * 3.35, pz = az + Math.sin(a) * 3.35;
      const yaw = -a + Math.PI * 0.5;
      pushBox(bodyGeos, 1.08, 2.7, 1.05, px, -1.34, pz, yaw, 0x1a222b, 0x2c3845, true, 0.20);
      pushBox(bodyGeos, 0.94, 0.40, 0.42, px, 0.20, pz, yaw, 0x2c3845, 0x405061, true, 0.42);
      pushBox(metalTarget, 0.96, 0.06, 0.46, px, 0.43, pz, yaw, 0x627282, 0x8799ab, true, 0.15);
      if (i % 2 === 0) pushLedBox(ledGeos, 0.36, 0.032, 0.12, px, 0.48, pz, yaw, 0x5c8ab5, 0.58);
    }
  }

  // Assemble merged batches (<= 4 draw calls desktop, <= 3 draw calls lite)
  const bodyPacked = packBuffers(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col);
  if (bodyPacked) bodyGeos.push(bodyPacked);
  const metalPacked = packBuffers(metalArrs.pos, metalArrs.norm, metalArrs.uv, metalArrs.col);
  if (metalPacked) (lite ? bodyGeos : metalGeos).push(metalPacked);

  const bake = (list, mat, castShadow, receiveShadow, name) => {
    if (!list.length) return null;
    const merged = mergeGeometries(list, false);
    for (const g of list) g.dispose();
    if (!merged) return null;
    const m = new THREE.Mesh(merged, mat);
    m.name = name;
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    group.add(m);
    return m;
  };

  // Draw Call 1: Stepped architectural concrete/slate wall chassis & plinths
  const bodyStdOpts = {
    map: diffTex,
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.14,
  };
  if (normTex) {
    bodyStdOpts.normalMap = normTex;
    bodyStdOpts.normalScale = new THREE.Vector2(0.42, 0.42);
  }
  const bodyStdMat = new THREE.MeshStandardMaterial(bodyStdOpts);
  const bodyLiteMat = new THREE.MeshLambertMaterial({ map: diffTex, vertexColors: true });
  injectWorldFogOfWar(bodyStdMat, visionUniforms);
  injectWorldFogOfWar(bodyLiteMat, visionUniforms);
  const bodyMesh = bake(bodyGeos, lite ? bodyLiteMat : bodyStdMat, !lite, !lite, 'wall-body');
  if (bodyMesh) bodyMesh.userData._altMaterials = [bodyStdMat, bodyLiteMat];
  else { bodyStdMat.dispose(); bodyLiteMat.dispose(); }

  // Draw Call 2 (desktop): Brushed metallic top coping strips, stanchions & bollards
  let metalMesh = null;
  let metalStdMat = null;
  let metalLiteMat = null;
  if (!lite && metalGeos.length) {
    metalStdMat = new THREE.MeshStandardMaterial({
      map: diffTex,
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.72,
    });
    metalLiteMat = new THREE.MeshLambertMaterial({ map: diffTex, vertexColors: true });
    injectWorldFogOfWar(metalStdMat, visionUniforms);
    injectWorldFogOfWar(metalLiteMat, visionUniforms);
    metalMesh = bake(metalGeos, metalStdMat, true, true, 'wall-metal');
    if (metalMesh) metalMesh.userData._altMaterials = [metalStdMat, metalLiteMat];
    else { metalStdMat.dispose(); metalLiteMat.dispose(); }
  }

  // Draw Call 3: Grounded floor AO contact skirts
  let aoMesh = null;
  const aoGeo = packBuffers(aoArrs.pos, aoArrs.norm, aoArrs.uv, null);
  if (aoGeo) {
    const aoMat = new THREE.MeshBasicMaterial({
      color: 0x070a0f,
      alphaMap: aoAlphaTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    aoMesh = new THREE.Mesh(aoGeo, aoMat);
    aoMesh.name = 'wall-ao-skirt';
    aoMesh.castShadow = false;
    aoMesh.receiveShadow = false;
    aoMesh.matrixAutoUpdate = false;
    aoMesh.updateMatrix();
    group.add(aoMesh);
  } else {
    aoAlphaTex.dispose();
  }

  // Draw Call 4: Recessed sub-threshold server-status LED trim strips (luminance < 0.80 -> zero bloom)
  let ledMesh = null;
  if (ledGeos.length) {
    const ledMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: true,
    });
    injectWorldFogOfWar(ledMat, visionUniforms, { mode: 'emissive', dimMin: 0.24 });
    ledMesh = bake(ledGeos, ledMat, false, false, 'wall-trim-led');
  }

  let curHasShadow = !lite;
  const setLite = (lt) => {
    const isLite = !!lt;
    const sh = !isLite && curHasShadow;
    if (bodyMesh) {
      bodyMesh.material = isLite ? bodyLiteMat : bodyStdMat;
      bodyMesh.castShadow = sh;
      bodyMesh.receiveShadow = sh;
    }
    if (metalMesh) {
      metalMesh.material = isLite ? metalLiteMat : metalStdMat;
      metalMesh.castShadow = sh;
      metalMesh.receiveShadow = sh;
    }
    if (aoMesh) aoMesh.visible = !isLite;
    if (ledMesh) ledMesh.visible = !isLite;
  };
  const setQuality = (s) => {
    const isLite = !!(s && s.lite);
    curHasShadow = !isLite && (!s || s.shadow !== 'off');
    setLite(isLite);
  };
  setLite(lite);
  group.userData.setLite = setLite;
  group.userData.setQuality = setQuality;

  return { group, setDoor() {}, update() {}, setLite, setQuality };
}

export function makeWalls(world, aniso = 8, lite = false, visionUniforms = null) {
  if (!world || world.id === '5v5') return make5v5Walls(world, aniso, lite, visionUniforms);

  const group = new THREE.Group();
  group.name = 'walls-story';
  const { diffTex, normTex, aoAlphaTex } = makeWallTextures(aniso, lite);

  const solid = [], metal = [], glass = [], trim = [];
  const bodyArrs = { pos: [], norm: [], uv: [], col: [] };
  const metalArrs = { pos: [], norm: [], uv: [], col: [] };
  const aoArrs = { pos: [], norm: [], uv: [] };
  const metalTarget = lite ? solid : metal;

  for (const w of (world && world.walls) || []) {
    const st = WALL_STYLE[w.look] || WALL_STYLE.partition;
    const h = st.storyH || st.h;
    if (w.kind === 'poly' && w.pts && w.pts.length >= 3) {
      buildTechPolyWall(w, { ...st, h }, lite, bodyArrs, metalArrs, aoArrs, metalTarget, trim);
    } else if (w.kind === 'seg') {
      const dx = (w.x2 - w.x1) * S, dz = (w.y2 - w.y1) * S;
      const th = (w.w || 30) * S;
      const len = Math.hypot(dx, dz) + th;
      const mx = (w.x1 + w.x2) * 0.5 * S, mz = (w.y1 + w.y2) * 0.5 * S;
      const yaw = -Math.atan2(dz, dx);

      // Plinth + partition body (or glass upper transom) + metallic top coping
      if (w.look === 'glass') {
        pushBox(solid, len, 0.24, th, mx, 0.12, mz, yaw, 0x202b33, 0x354854, true, 0.44);
        pushBox(glass, len - 0.02, Math.max(0.18, h - 0.30), th * 0.42, mx, 0.24 + Math.max(0.18, h - 0.30) * 0.5, mz, yaw, 0x2d5866, 0x457c8c, false, 0.15);
      } else {
        pushBox(solid, len, 0.14, th, mx, 0.07, mz, yaw, 0x1c242e, 0x26313d, true, 0.48);
        pushBox(solid, len - 0.02, Math.max(0.16, h - 0.20), th * 0.90, mx, 0.14 + Math.max(0.16, h - 0.20) * 0.5, mz, yaw, st.col, st.hi, true, 0.22);
      }
      pushBox(metalTarget, len, 0.06, th * 0.96, mx, h - 0.03, mz, yaw, st.metal, 0x9aaab8, true, 0.15);
      pushLedBox(trim, Math.max(0.12, len - 0.10), 0.024, th * 0.26, mx, h + 0.012, mz, yaw, st.led, 0.62);
    } else if (w.kind === 'rect') {
      const ww = w.w * S, hh = w.h * S;
      const mx = (w.x + w.w * 0.5) * S, mz = (w.y + w.h * 0.5) * S;
      pushBox(solid, ww, 0.14, hh, mx, 0.07, mz, 0, 0x1c242e, 0x26313d, true, 0.48);
      pushBox(solid, Math.max(0.06, ww - 0.04), Math.max(0.16, h - 0.20), Math.max(0.06, hh - 0.04), mx, 0.14 + Math.max(0.16, h - 0.20) * 0.5, mz, 0, st.col, st.hi, true, 0.22);
      pushBox(metalTarget, ww, 0.06, hh, mx, h - 0.03, mz, 0, st.metal, 0x9aaab8, true, 0.15);
    } else if (w.kind === 'circle') {
      const r = w.r * S, cx = w.x * S, cz = w.y * S;
      if (w.look === 'plant') {
        pushCyl(solid, r * 0.78, r * 0.66, 0.28, 10, cx, 0.14, cz, 0, 0x273038, 0x3f4c57, true, 0.45);
        pushCyl(solid, r * 0.95, r * 0.55, 0.34, 8, cx, 0.45, cz, 0, 0x1e4a36, 0x347555, true, 0.25);
      } else {
        pushCyl(solid, r * 0.96, r, Math.max(0.16, h - 0.06), 12, cx, Math.max(0.16, h - 0.06) * 0.5, cz, 0, st.col, st.hi, true, 0.42);
        pushCyl(metalTarget, r, r, 0.06, 12, cx, h - 0.03, cz, 0, st.metal, 0x9aaab8, true, 0.15);
      }
    }
  }

  const bodyPacked = packBuffers(bodyArrs.pos, bodyArrs.norm, bodyArrs.uv, bodyArrs.col);
  if (bodyPacked) solid.push(bodyPacked);
  const metalPacked = packBuffers(metalArrs.pos, metalArrs.norm, metalArrs.uv, metalArrs.col);
  if (metalPacked) (lite ? solid : metal).push(metalPacked);

  const mk = (list, mat, castShadow, receiveShadow, name) => {
    if (!list.length) return null;
    const merged = mergeGeometries(list, false);
    for (const g of list) g.dispose();
    if (!merged) return null;
    const m = new THREE.Mesh(merged, mat);
    m.name = name;
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    group.add(m);
    return m;
  };

  const solidStdOpts = {
    map: diffTex,
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.14,
  };
  if (normTex) {
    solidStdOpts.normalMap = normTex;
    solidStdOpts.normalScale = new THREE.Vector2(0.4, 0.4);
  }
  const solidStdMat = new THREE.MeshStandardMaterial(solidStdOpts);
  const solidLiteMat = new THREE.MeshLambertMaterial({ map: diffTex, vertexColors: true });
  injectWorldFogOfWar(solidStdMat, visionUniforms);
  injectWorldFogOfWar(solidLiteMat, visionUniforms);
  const solidMesh = mk(solid, lite ? solidLiteMat : solidStdMat, !lite, !lite, 'story-wall-body');
  if (solidMesh) solidMesh.userData._altMaterials = [solidStdMat, solidLiteMat];
  else { solidStdMat.dispose(); solidLiteMat.dispose(); }

  let metalMesh = null;
  let metalStdMat = null;
  let metalLiteMat = null;
  if (!lite && metal.length) {
    metalStdMat = new THREE.MeshStandardMaterial({
      map: diffTex,
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.72,
    });
    metalLiteMat = new THREE.MeshLambertMaterial({ map: diffTex, vertexColors: true });
    injectWorldFogOfWar(metalStdMat, visionUniforms);
    injectWorldFogOfWar(metalLiteMat, visionUniforms);
    metalMesh = mk(metal, metalStdMat, true, true, 'story-wall-metal');
    if (metalMesh) metalMesh.userData._altMaterials = [metalStdMat, metalLiteMat];
    else { metalStdMat.dispose(); metalLiteMat.dispose(); }
  }

  let glassMesh = null;
  let glassStdMat = null;
  let glassLiteMat = null;
  if (glass.length) {
    glassStdMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      roughness: 0.18,
      metalness: 0.12,
      depthWrite: false,
    });
    glassLiteMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    injectWorldFogOfWar(glassStdMat, visionUniforms);
    injectWorldFogOfWar(glassLiteMat, visionUniforms);
    glassMesh = mk(glass, lite ? glassLiteMat : glassStdMat, false, !lite, 'story-wall-glass');
    if (glassMesh) glassMesh.userData._altMaterials = [glassStdMat, glassLiteMat];
    else { glassStdMat.dispose(); glassLiteMat.dispose(); }
  }

  const trimMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true });
  injectWorldFogOfWar(trimMat, visionUniforms, { mode: 'emissive', dimMin: 0.24 });
  const trimMesh = mk(trim, trimMat, false, false, 'story-wall-trim');
  if (!trimMesh) trimMat.dispose();

  let aoMesh = null;
  const aoGeo = packBuffers(aoArrs.pos, aoArrs.norm, aoArrs.uv, null);
  if (aoGeo) {
    aoMesh = new THREE.Mesh(aoGeo, new THREE.MeshBasicMaterial({
      color: 0x070a0f,
      alphaMap: aoAlphaTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));
    aoMesh.name = 'story-wall-ao';
    aoMesh.castShadow = false;
    aoMesh.receiveShadow = false;
    aoMesh.matrixAutoUpdate = false;
    aoMesh.updateMatrix();
    group.add(aoMesh);
  } else {
    aoAlphaTex.dispose();
  }

  // Animated Story Mode security doors (lockin, keycard, boss, auto)
  const dl = (world && world.doors) || [];
  const KEY_COL = { blue: 0x39c2ff, red: 0xff5e5e, gold: 0xffd23f };
  const recs = new Map(), list = [];
  let slabs = null, lamps = null;
  let slabStdMat = null, slabLiteMat = null;
  if (dl.length) {
    const slabGeo = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0);
    slabStdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.52 });
    slabLiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    injectWorldFogOfWar(slabStdMat, visionUniforms);
    injectWorldFogOfWar(slabLiteMat, visionUniforms);
    slabs = new THREE.InstancedMesh(slabGeo, lite ? slabLiteMat : slabStdMat, dl.length);
    slabs.userData._altMaterials = [slabStdMat, slabLiteMat];
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
    injectWorldFogOfWar(lampMat, visionUniforms, { mode: 'emissive', dimMin: 0.28 });
    lamps = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.10, 0.22),
      lampMat,
      dl.length,
    );
    slabs.name = 'story-door-slabs';
    lamps.name = 'story-door-lamps';
    slabs.castShadow = !lite;
    slabs.receiveShadow = !lite;
    slabs.frustumCulled = lamps.frustumCulled = false;
    group.add(slabs, lamps);

    dl.forEach((d, i) => {
      const dx = (d.x2 - d.x1) * S, dz = (d.y2 - d.y1) * S;
      const rawLen = Math.hypot(dx, dz) || 0.1;
      const len = rawLen + 0.1;
      const ux = dx / rawLen, uz = dz / rawLen;
      const c = new THREE.Color(d.kind === 'keycard' ? (KEY_COL[d.key] ?? DOOR_COL.keycard) : (DOOR_COL[d.kind] || DOOR_COL.auto));
      const r = {
        i, d, len,
        yaw: -Math.atan2(dz, dx),
        x: d.x1 * S - ux * 0.05,
        z: d.y1 * S - uz * 0.05,
        ux, uz, col: c,
        k: 1, want: 1, glow: -1,
        pulse: d.kind === 'keycard' || d.kind === 'boss',
      };
      const open = !(d.kind === 'keycard' || d.kind === 'boss');
      r.k = r.want = open ? 0.06 : 1;
      slabs.setColorAt(i, new THREE.Color(c).multiplyScalar(0.52));
      lamps.setColorAt(i, new THREE.Color(c).multiplyScalar(0.8));
      recs.set(d.id, r);
      list.push(r);
    });
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  const writeDoor = (r) => {
    Q.setFromAxisAngle(UP, r.yaw);
    slabs.setMatrixAt(r.i, M.compose(P.set(r.x, 0, r.z), Q, V.set(r.len * r.k, 1.22, 0.14)));
    const lk = r.k > 0.5 ? 1 : 0;
    lamps.setMatrixAt(r.i, M.compose(P.set(r.x + r.ux * r.len * 0.5, 1.30, r.z + r.uz * r.len * 0.5), Q, V.set(lk, lk, lk)));
  };
  list.forEach(writeDoor);

  let curHasShadow = !lite;
  const setLite = (lt) => {
    const isLite = !!lt;
    const sh = !isLite && curHasShadow;
    if (solidMesh) {
      solidMesh.material = isLite ? solidLiteMat : solidStdMat;
      solidMesh.castShadow = sh;
      solidMesh.receiveShadow = sh;
    }
    if (metalMesh) {
      metalMesh.material = isLite ? metalLiteMat : metalStdMat;
      metalMesh.castShadow = sh;
      metalMesh.receiveShadow = sh;
    }
    if (glassMesh) {
      glassMesh.material = isLite ? glassLiteMat : glassStdMat;
      glassMesh.castShadow = false;
      glassMesh.receiveShadow = sh;
    }
    if (trimMesh) trimMesh.visible = !isLite;
    if (aoMesh) aoMesh.visible = !isLite;
    if (slabs) {
      slabs.material = isLite ? slabLiteMat : slabStdMat;
      slabs.castShadow = sh;
      slabs.receiveShadow = sh;
    }
  };
  const setQuality = (s) => {
    const isLite = !!(s && s.lite);
    curHasShadow = !isLite && (!s || s.shadow !== 'off');
    setLite(isLite);
  };
  setLite(lite);
  group.userData.setLite = setLite;
  group.userData.setQuality = setQuality;

  return {
    group,
    setLite,
    setQuality,
    setDoor(id, state) {
      const r = recs.get(id);
      if (r) {
        r.want = state === 'open' ? 0.06 : 1;
        r.pulse = state === 'locked' || (state !== 'open' && (r.d.kind === 'keycard' || r.d.kind === 'boss'));
      }
    },
    update(dt, t = 0) {
      if (!list.length) return;
      let colorDirty = false, matDirty = false;
      for (const r of list) {
        if (r.k !== r.want) {
          r.k += (r.want - r.k) * Math.min(1, dt * 7);
          if (Math.abs(r.want - r.k) < 0.004) r.k = r.want;
          writeDoor(r);
          matDirty = true;
        }
        const glow = r.k > 0.5 ? (r.pulse ? 0.65 + 0.18 * Math.sin(t * 2.4 + r.i) : 0.78) : 0;
        if (glow !== r.glow) {
          lamps.setColorAt(r.i, C.copy(r.col).multiplyScalar(glow));
          r.glow = glow;
          colorDirty = true;
        }
      }
      if (matDirty) {
        slabs.instanceMatrix.needsUpdate = true;
        lamps.instanceMatrix.needsUpdate = true;
      }
      if (colorDirty) lamps.instanceColor.needsUpdate = true;
    },
  };
}
