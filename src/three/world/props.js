// world/props.js - sculpted instanced programmer-office dev props placed deterministically along
// base perimeters, lane edges, river embankments, and jungle wall clearings. Strictly respects
// nav/lane/river/camp/structure clearances and packs into <= 4 InstancedMesh draw calls on high
// (<= 2 on lite) within the <= 5,500 desktop / <= 2,200 mobile triangle budget, zero per-frame allocs.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S } from './ground.js';
import {
  LANES, LANE_WIDTH, RIVER, RIVER_PATH, CAMPS, EPIC_SPOTS, STRUCTURES, FOUNTAIN, BASE_RADIUS, distToSeg,
} from '../../../shared/moba/map.js';
import { wallDist as navWallDist } from '../../../shared/moba/nav.js';

const _tmpCol = new THREE.Color();

function prep(g0, hex, glow = 0) {
  const g = g0.index ? g0.toNonIndexed() : g0;
  if (g !== g0) g0.dispose();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  _tmpCol.setHex(hex);
  const colArr = new Float32Array(n * 3);
  const glowArr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    colArr[i * 3] = _tmpCol.r;
    colArr[i * 3 + 1] = _tmpCol.g;
    colArr[i * 3 + 2] = _tmpCol.b;
    glowArr[i] = glow;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(glowArr, 1));
  return g;
}

/** Tapered 4-sided frustum prism (16 tris closed, 8 tris open-ended; never a flat box). */
function taperPrism(wBot, dBot, wTop, dTop, h, hex, glow = 0, openEnded = false) {
  const g = new THREE.CylinderGeometry(0.70710678, 0.70710678, h, 4, 1, openEnded);
  g.rotateY(Math.PI * 0.25);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const isTop = pos.getY(i) > 0;
    pos.setX(i, pos.getX(i) * (isTop ? wTop : wBot));
    pos.setZ(i, pos.getZ(i) * (isTop ? dTop : dBot));
  }
  g.computeVertexNormals();
  return prep(g, hex, glow);
}

/** Chamfered top-bevel slab (24 tris). */
function bevelSlab(w, h, d, bev, hex, glow = 0) {
  const b = Math.min(bev, w * 0.28, h * 0.40, d * 0.28);
  const body = taperPrism(w, d, w, d, Math.max(0.002, h - b), hex, glow, true).translate(0, -b * 0.5, 0);
  const cap = taperPrism(w, d, w - b * 2, d - b * 2, b, hex, glow, false).translate(0, h * 0.5 - b * 0.5, 0);
  const merged = mergeGeometries([body, cap], false);
  body.dispose(); cap.dispose();
  return merged;
}

/** Lathe revolved solid around Y axis. */
function lathe(pts, segs, hex, glow = 0) {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const g = new THREE.LatheGeometry(vecs, segs);
  g.computeVertexNormals();
  return prep(g, hex, glow);
}

function taperCyl(rTop, rBot, h, segs, hex, glow = 0, openEnded = false) {
  return prep(new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, openEnded), hex, glow);
}

function sculptedSphere(r, hex, glow = 0) {
  const g = new THREE.IcosahedronGeometry(r, 0);
  g.computeVertexNormals();
  return prep(g, hex, glow);
}

function mergeList(parts) {
  const geo = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return geo;
}

/** Compact sculpted ceramic coffee mug with flared rim highlight, dark coffee top, and arched handle. */
function makeMugParts(ox, oy, oz, sc = 1, yaw = 0, stripeHex = 0xe05248) {
  const parts = [];
  // Tapered ceramic body + flared rim highlight lip
  const cup = lathe([
    [0.036, 0.0],
    [0.047, 0.072],
    [0.052, 0.088],
    [0.042, 0.088],
  ], 6, 0xeae6de);
  const rim = taperCyl(0.052, 0.049, 0.011, 6, 0xffffff, 0.28, true).translate(0, 0.084, 0);
  const coffee = taperCyl(0.042, 0.042, 0.006, 6, 0x3b1f10).translate(0, 0.078, 0);
  const band = taperCyl(0.049, 0.046, 0.018, 6, stripeHex, 0, true).translate(0, 0.044, 0);
  const handle = taperPrism(0.016, 0.012, 0.028, 0.012, 0.046, 0xeae6de, 0, true)
    .rotateZ(-0.12).translate(0.054, 0.046, 0);
  parts.push(cup, rim, coffee, band, handle);
  for (const g of parts) {
    if (sc !== 1) g.scale(sc, sc, sc);
    if (yaw) g.rotateY(yaw);
    g.translate(ox, oy, oz);
  }
  return parts;
}

/** Compact sculpted flanged cable reel with wrapped Cat6 coil. */
function makeCableReelParts(ox, oy, oz, sc = 1, yaw = 0, cableHex = 0x2ca9d8) {
  const parts = [];
  const drum = lathe([
    [0.098, 0.0],
    [0.098, 0.018],
    [0.050, 0.022],
    [0.050, 0.094],
    [0.098, 0.098],
    [0.098, 0.114],
    [0.018, 0.114],
  ], 6, 0x3c4452);
  const coil = taperCyl(0.086, 0.088, 0.068, 6, cableHex, 0, true).translate(0, 0.058, 0);
  const stub = taperPrism(0.020, 0.10, 0.014, 0.085, 0.014, cableHex, 0, true)
    .rotateY(0.45).translate(0.082, 0.008, 0.058);
  parts.push(drum, coil, stub);
  for (const g of parts) {
    if (sc !== 1) g.scale(sc, sc, sc);
    if (yaw) g.rotateY(yaw);
    g.translate(ox, oy, oz);
  }
  return parts;
}

/** Batch 1: Curved dual-monitor workstation + mechanical keyboard + desk lamp + ceramic mug. */
function buildWorkstationGeo() {
  const p = [];
  // Chamfered standing desk top + tapered leg stanchions
  p.push(bevelSlab(0.58, 0.032, 0.30, 0.008, 0x343c4a).translate(0, 0.24, 0));
  for (const sx of [-0.23, 0.23]) {
    p.push(taperPrism(0.036, 0.042, 0.026, 0.032, 0.22, 0x5c697d, 0, true).translate(sx, 0.115, -0.02));
    p.push(taperPrism(0.044, 0.23, 0.032, 0.20, 0.020, 0x262d38, 0, true).translate(sx, 0.010, 0));
  }
  // Dual-monitor stand column
  p.push(taperCyl(0.018, 0.034, 0.12, 5, 0x586578, 0, true).translate(0, 0.315, -0.09));
  // Curved dual monitors angled inward with dark IDE glow screens (< 0.85 linear luminance)
  for (const side of [-1, 1]) {
    const yaw = -side * 0.29;
    const cx = side * 0.125;
    const cz = -0.055;
    p.push(taperPrism(0.24, 0.024, 0.225, 0.016, 0.15, 0x1c222d).rotateY(yaw).translate(cx, 0.365, cz));
    const screenHex = side < 0 ? 0x1e6c96 : 0x1d7c74;
    p.push(taperPrism(0.208, 0.008, 0.204, 0.006, 0.122, screenHex, 0.64, true)
      .rotateY(yaw).translate(cx + Math.sin(yaw) * 0.014, 0.365, cz + Math.cos(yaw) * 0.014));
  }
  // Tapered mechanical keyboard with stepped keycap bank
  p.push(taperPrism(0.22, 0.088, 0.206, 0.076, 0.018, 0x262d3a).rotateX(0.09).translate(-0.02, 0.264, 0.068));
  p.push(taperPrism(0.192, 0.056, 0.184, 0.050, 0.010, 0x9aa6bd, 0, true).rotateX(0.09).translate(-0.02, 0.275, 0.064));
  // Articulated office desk lamp with warm glowing shade (< 0.80 luminance)
  p.push(taperCyl(0.028, 0.046, 0.020, 5, 0x4b5566).translate(-0.23, 0.264, -0.05));
  p.push(taperCyl(0.007, 0.009, 0.16, 4, 0x6f7d91, 0, true).rotateZ(-0.26).translate(-0.22, 0.34, -0.04));
  p.push(taperCyl(0.016, 0.046, 0.046, 6, 0x2f3745).rotateZ(0.38).translate(-0.18, 0.425, -0.02));
  p.push(taperCyl(0.032, 0.018, 0.010, 5, 0xd99e3c, 0.72, true).rotateZ(0.38).translate(-0.172, 0.40, -0.02));
  // Perched ceramic coffee mug on right desk corner
  p.push(...makeMugParts(0.22, 0.256, 0.055, 0.78, -0.5, 0x39a8ff));
  return mergeList(p);
}

/** Batch 2: Tall ventilated server-rack cabinet with status LED bars + sculpted cable reel. */
function buildServerRackGeo() {
  const p = [];
  p.push(taperPrism(0.29, 0.27, 0.26, 0.24, 0.036, 0x181d26, 0, true).translate(-0.04, 0.018, 0));
  p.push(bevelSlab(0.26, 0.44, 0.23, 0.012, 0x232a36).translate(-0.04, 0.256, 0));
  p.push(taperPrism(0.25, 0.22, 0.20, 0.17, 0.030, 0x4d5b70).translate(-0.04, 0.491, 0));
  // Recessed ventilated front louvers + glowing multi-color status LED bars (< 0.82 luminance)
  const ledColors = [0x45c962, 0x2ea6e0, 0xd84c4c];
  for (let i = 0; i < 3; i++) {
    const y = 0.13 + i * 0.115;
    p.push(taperPrism(0.21, 0.016, 0.195, 0.010, 0.028, 0x161b23, 0, true).rotateX(0.18).translate(-0.04, y, 0.116));
    p.push(taperPrism(0.17, 0.010, 0.165, 0.008, 0.014, ledColors[i], 0.76, true).translate(-0.04, y + 0.044, 0.118));
  }
  p.push(...makeCableReelParts(0.19, 0.0, 0.06, 0.92, 0.4, 0x32aedb));
  return mergeList(p);
}

/** Batch 3: Iconic sculpted bright-yellow rubber duck + ceramic coffee mug on a beveled coaster. */
function buildDuckMugGeo() {
  const p = [];
  // Chamfered octagonal dark-slate coaster
  p.push(taperCyl(0.20, 0.22, 0.016, 8, 0x252d3a).translate(0, 0.008, 0));
  // Iconic sculpted bright yellow rubber duck (sphere body + tail + head + swept wings + orange beak)
  const dx = -0.065, dz = 0.015;
  p.push(sculptedSphere(0.084, 0xffd23f).scale(1.25, 0.88, 0.96).translate(dx, 0.082, dz));
  p.push(taperCyl(0.012, 0.044, 0.062, 5, 0xffc624, 0, true).rotateZ(0.75).translate(dx - 0.095, 0.114, dz));
  p.push(sculptedSphere(0.056, 0xffd74a).translate(dx + 0.068, 0.168, dz));
  for (const sz of [-1, 1]) {
    p.push(taperPrism(0.085, 0.022, 0.062, 0.012, 0.048, 0xf2bc1e, 0, true)
      .rotateY(sz * 0.24).translate(dx - 0.008, 0.094, dz + sz * 0.072));
  }
  p.push(taperPrism(0.022, 0.042, 0.010, 0.026, 0.048, 0xff7b1c).rotateZ(-Math.PI * 0.5).translate(dx + 0.132, 0.162, dz));
  // Sculpted ceramic coffee mug with rim highlight beside the duck
  p.push(...makeMugParts(0.095, 0.016, -0.02, 1.10, -0.75, 0xe8554a));
  return mergeList(p);
}

/** Batch 4: Sculpted traffic / wet-floor warning cone + compact patch-cable reel. */
function buildHazardConeGeo() {
  const p = [];
  // Weighted octagonal base + tall tapered hazard cone with white reflective stripes
  p.push(taperCyl(0.11, 0.135, 0.026, 6, 0x262b34).translate(-0.04, 0.013, 0));
  p.push(lathe([
    [0.090, 0.024],
    [0.026, 0.315],
    [0.016, 0.330],
  ], 6, 0xf08c24).translate(-0.04, 0, 0));
  p.push(taperCyl(0.050, 0.060, 0.046, 6, 0xf0f4fa, 0.34, true).translate(-0.04, 0.195, 0));
  p.push(taperCyl(0.032, 0.040, 0.032, 6, 0xf0f4fa, 0.34, true).translate(-0.04, 0.272, 0));
  // Angled yellow A-frame wet-floor caution plaque
  p.push(taperPrism(0.09, 0.018, 0.072, 0.014, 0.18, 0xffcc29, 0, true).rotateX(0.24).translate(0.105, 0.088, 0.03));
  p.push(taperPrism(0.09, 0.018, 0.072, 0.014, 0.18, 0xe6b41e, 0, true).rotateX(-0.24).translate(0.105, 0.088, -0.03));
  // Compact amber cable spool behind the cone
  p.push(...makeCableReelParts(-0.09, 0.0, -0.11, 0.68, 1.1, 0xe6a12e));
  return mergeList(p);
}

/** Shared PBR material with sub-threshold vertex-driven emissive glow (< 0.85 luminance). */
function makePropMaterial(roughness, metalness) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness,
  });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += min(vColor.rgb * vGlow, vec3(0.82));');
  };
  return mat;
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedOf(id) {
  let h = 2166136261;
  for (const ch of String(id || 'w')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function distToRiver(x, y) {
  const pts = RIVER_PATH && RIVER_PATH.length >= 2 ? RIVER_PATH : [RIVER.from, RIVER.to];
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, distToSeg(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y));
  }
  return best;
}

export function makeProps(world, lite = false) {
  const walls = (world && world.walls) || [];
  const bushes = (world && world.bushes) || [];
  const doors = (world && world.doors) || [];
  const is5v5 = !world || world.id === '5v5';
  const mapW = (world && world.w) || 6000;
  const mapH = (world && world.h) || 6000;
  const rnd = mulberry(seedOf(world && world.id));

  const wallDist = (x, y) => {
    let best = 1e9;
    for (const w of walls) best = Math.min(best, navWallDist(x, y, w));
    return best;
  };
  const inBush = (x, y, pad) => bushes.some((b) => (
    b.kind === 'circle'
      ? Math.hypot(x - b.x, y - b.y) < b.r + pad
      : distToSeg(x, y, b.x1, b.y1, b.x2, b.y2) < b.w / 2 + pad
  ));

  const ok = (x, y) => {
    if (x < 130 || y < 130 || x > mapW - 130 || y > mapH - 130) return false;
    if (wallDist(x, y) < 55 || inBush(x, y, 45)) return false;
    for (const d of doors) if (distToSeg(x, y, d.x1, d.y1, d.x2, d.y2) < 200) return false;
    if (!is5v5) return true;
    for (const pts of Object.values(LANES)) {
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSeg(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) < LANE_WIDTH / 2 + 85) return false;
      }
    }
    if (distToRiver(x, y) < RIVER.width / 2 + 70) return false;
    for (const c of CAMPS) if (Math.hypot(x - c.x, y - c.y) < 260) return false;
    for (const e of Object.values(EPIC_SPOTS)) if (Math.hypot(x - e.x, y - e.y) < 380) return false;
    for (const s of STRUCTURES) if (Math.hypot(x - s.x, y - s.y) < 220) return false;
    for (const f of [FOUNTAIN.blue, FOUNTAIN.red]) if (Math.hypot(x - f.x, y - f.y) < BASE_RADIUS * 0.45) return false;
    return true;
  };

  // Candidate slots: [x, y, yaw, zone] where zone guides thematic vignette distribution
  const cand = [];
  for (const w of walls) {
    if (w.kind === 'poly' && w.pts && w.pts.length >= 3) {
      for (let i = 0; i < w.pts.length; i += 2) {
        const a = w.pts[i], b = w.pts[(i + 1) % w.pts.length];
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        const nx = dy / L, ny = -dx / L;
        const o = 72 + rnd() * 36;
        const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
        cand.push([mx + nx * o, my + ny * o, Math.atan2(nx, ny), w.baseWall ? 'base' : 'jungle']);
        cand.push([mx - nx * o, my - ny * o, Math.atan2(-nx, -ny), w.baseWall ? 'base' : 'jungle']);
      }
    } else if (w.kind === 'seg') {
      const dx = w.x2 - w.x1, dy = w.y2 - w.y1, L = Math.hypot(dx, dy) || 1;
      const n = Math.max(1, Math.round(L / 280));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.25 + rnd() * 0.5) / n;
        const s = rnd() < 0.5 ? 1 : -1;
        const nx = (-dy / L) * s, ny = (dx / L) * s;
        const o = w.w / 2 + 72 + rnd() * 34;
        cand.push([w.x1 + dx * t + nx * o, w.y1 + dy * t + ny * o, Math.atan2(nx, ny), 'jungle']);
      }
    } else if (w.kind === 'rect') {
      const per = 2 * (w.w + w.h), n = Math.max(1, Math.round(per / 480));
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283;
        const cx = w.x + w.w / 2 + Math.cos(a) * (w.w / 2 + 78);
        const cy = w.y + w.h / 2 + Math.sin(a) * (w.h / 2 + 78);
        cand.push([cx, cy, Math.atan2(Math.cos(a), Math.sin(a)), 'jungle']);
      }
    }
  }
  for (const b of bushes) {
    if (b.kind === 'circle') {
      for (let i = 0; i < 2; i++) {
        const a = rnd() * 6.283;
        cand.push([b.x + Math.cos(a) * (b.r + 74), b.y + Math.sin(a) * (b.r + 74), a, 'planter']);
      }
    } else {
      const dx = b.x2 - b.x1, dy = b.y2 - b.y1, L = Math.hypot(dx, dy) || 1;
      const n = Math.max(1, Math.round(L / 460));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.2 + rnd() * 0.6) / n, s = rnd() < 0.5 ? 1 : -1;
        const nx = (-dy / L) * s, ny = (dx / L) * s;
        const o = b.w / 2 + 72;
        cand.push([b.x1 + dx * t + nx * o, b.y1 + dy * t + ny * o, Math.atan2(nx, ny), 'planter']);
      }
    }
  }
  if (is5v5) {
    for (const f of [FOUNTAIN.blue, FOUNTAIN.red]) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + rnd() * 0.25;
        const r = BASE_RADIUS * (0.58 + rnd() * 0.34);
        cand.push([f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a)), 'base']);
      }
    }
    for (const pts of Object.values(LANES)) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
        const steps = Math.max(1, Math.floor(L / 680));
        for (let k = 0; k < steps; k++) {
          const t = (k + 0.3 + rnd() * 0.4) / steps;
          const s = rnd() < 0.5 ? 1 : -1;
          const nx = (-dy / L) * s, ny = (dx / L) * s;
          const o = LANE_WIDTH / 2 + 102 + rnd() * 44;
          cand.push([a.x + dx * t + nx * o, a.y + dy * t + ny * o, Math.atan2(-nx, -ny), 'lane']);
        }
      }
    }
    const rPts = RIVER_PATH && RIVER_PATH.length >= 2 ? RIVER_PATH : [RIVER.from, RIVER.to];
    for (let i = 0; i < rPts.length - 1; i++) {
      const a = rPts[i], b = rPts[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      for (const s of [-1, 1]) {
        const nx = (-dy / L) * s, ny = (dx / L) * s;
        const o = RIVER.width / 2 + 88 + rnd() * 38;
        cand.push([(a.x + b.x) * 0.5 + nx * o, (a.y + b.y) * 0.5 + ny * o, Math.atan2(-nx, -ny), 'river']);
      }
    }
  }

  for (let i = cand.length - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const tmp = cand[i]; cand[i] = cand[j]; cand[j] = tmp;
  }

  const MAX_PER_BATCH = 6;
  const buckets = { ws: [], rk: [], dm: [], hz: [] };
  const placed = [];

  const pickBucket = (zone) => {
    const r = rnd();
    const order = zone === 'river'
      ? ['hz', 'dm', 'rk', 'ws']
      : zone === 'planter'
        ? (r < 0.52 ? ['hz', 'dm', 'ws', 'rk'] : ['dm', 'hz', 'ws', 'rk'])
        : zone === 'base'
          ? (r < 0.55 ? ['ws', 'rk', 'dm', 'hz'] : ['rk', 'ws', 'dm', 'hz'])
          : zone === 'lane'
            ? (r < 0.40 ? ['dm', 'ws', 'hz', 'rk'] : r < 0.72 ? ['ws', 'dm', 'hz', 'rk'] : ['hz', 'dm', 'ws', 'rk'])
            : (r < 0.46 ? ['rk', 'ws', 'dm', 'hz'] : r < 0.78 ? ['ws', 'rk', 'dm', 'hz'] : ['dm', 'hz', 'rk', 'ws']);
    for (const k of order) if (buckets[k].length < MAX_PER_BATCH) return k;
    return null;
  };

  for (const [x, y, yaw, zone] of cand) {
    if (placed.length >= MAX_PER_BATCH * 4) break;
    if (!ok(x, y)) continue;
    let tooClose = false;
    for (let i = 0; i < placed.length; i++) {
      if (Math.hypot(placed[i][0] - x, placed[i][1] - y) < 260) { tooClose = true; break; }
    }
    if (tooClose) continue;
    const key = pickBucket(zone);
    if (!key) break;
    placed.push([x, y]);
    const jitter = (rnd() - 0.5) * 0.42;
    const sc = 0.94 + rnd() * 0.22;
    const tint = 0.92 + rnd() * 0.12;
    buckets[key].push([x * S, y * S, yaw + jitter, sc, tint]);
  }

  if (!placed.length) return null;

  const group = new THREE.Group();
  group.name = 'props';

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _c = new THREE.Color();

  const sharedLiteMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  const buildBatch = (name, geo, stdMat, list, castShadow) => {
    if (!list.length) { geo.dispose(); stdMat.dispose(); return null; }
    const im = new THREE.InstancedMesh(geo, lite ? sharedLiteMat : stdMat, list.length);
    im.name = name;
    im.castShadow = castShadow;
    im.receiveShadow = !lite;
    im.frustumCulled = false;
    im.userData._stdMat = stdMat;
    im.userData._altMat = lite ? stdMat : sharedLiteMat;
    for (let i = 0; i < list.length; i++) {
      const [x, z, yaw, sc, tint] = list[i];
      _m.compose(_p.set(x, 0.002, z), _q.setFromAxisAngle(_up, yaw), _s.set(sc, sc, sc));
      im.setMatrixAt(i, _m);
      im.setColorAt(i, _c.setRGB(tint, tint, tint));
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.matrixAutoUpdate = false;
    im.updateMatrix();
    group.add(im);
    return im;
  };

  const wsMesh = buildBatch('props-workstations', buildWorkstationGeo(), makePropMaterial(0.56, 0.22), buckets.ws, !lite);
  const rkMesh = buildBatch('props-server-racks', buildServerRackGeo(), makePropMaterial(0.46, 0.40), buckets.rk, !lite);
  const dmMesh = buildBatch('props-ducks-mugs', buildDuckMugGeo(), makePropMaterial(0.38, 0.14), buckets.dm, false);
  const hzMesh = buildBatch('props-hazards', buildHazardConeGeo(), makePropMaterial(0.58, 0.18), buckets.hz, false);

  const wsFull = buckets.ws.length;
  const rkFull = buckets.rk.length;
  const dmFull = buckets.dm.length;
  const hzFull = buckets.hz.length;

  let curHasShadow = !lite;
  let curNoSmallShadow = !!lite;

  const swapBatchMat = (im, isLite) => {
    if (!im) return;
    const stdMat = im.userData._stdMat;
    im.material = isLite ? sharedLiteMat : stdMat;
    im.userData._altMat = isLite ? stdMat : sharedLiteMat;
  };

  const setLite = (lt) => {
    const isLite = !!lt;
    const recvSh = !isLite && curHasShadow;
    const castSh = !isLite && !curNoSmallShadow && curHasShadow;
    if (wsMesh) {
      swapBatchMat(wsMesh, isLite);
      wsMesh.visible = !isLite;
      wsMesh.count = isLite ? 0 : wsFull;
      wsMesh.castShadow = castSh;
      wsMesh.receiveShadow = recvSh;
    }
    if (rkMesh) {
      swapBatchMat(rkMesh, isLite);
      rkMesh.visible = true;
      rkMesh.count = isLite ? Math.max(1, Math.ceil(rkFull * 0.5)) : rkFull;
      rkMesh.castShadow = castSh;
      rkMesh.receiveShadow = recvSh;
    }
    if (dmMesh) {
      swapBatchMat(dmMesh, isLite);
      dmMesh.visible = true;
      dmMesh.count = isLite ? Math.max(1, Math.ceil(dmFull * 0.5)) : dmFull;
      dmMesh.castShadow = false;
      dmMesh.receiveShadow = recvSh;
    }
    if (hzMesh) {
      swapBatchMat(hzMesh, isLite);
      hzMesh.visible = !isLite;
      hzMesh.count = isLite ? 0 : hzFull;
      hzMesh.castShadow = false;
      hzMesh.receiveShadow = recvSh;
    }
  };
  const setQuality = (s) => {
    const isLite = !!(s && s.lite);
    curHasShadow = !isLite && (!s || s.shadow !== 'off');
    curNoSmallShadow = isLite || !!(s && (s.lodMode === 'med' || s.lodMode === 'low' || s.shadow === 'low' || s.shadow === 'off'));
    setLite(isLite);
  };

  group.userData.setLite = setLite;
  group.setQuality = setQuality;
  setLite(lite);
  group.userData.count = placed.length;
  return group;
}
