// units/gear.js - Sculpted 3-role PBR procedural gear (hats, weapons, off-hand tools, outfits, backpacks, vehicles)
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Plain ES-module Three.js r160, zero build step. Derived from shared/moba/champions.js `look` or Wave 2 custom builders.
// Bone-local frames (KayKit Rig_Medium / ProcRig, unscaled): +Y up the bone (hand grip -> tip), +Z = front of the body.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const GEAR_ROLE = Object.freeze({ MATTE: 0, METAL: 1, ACCENT: 2 });

const cacheFlat = new Map();
const cachePBR = new Map();
const customRegistry = new Map();

let MAT_SINGLE = null;
let MATS_PBR = null;

/** Legacy single-material export compatible with gearGeometry() non-grouped vertex-colored meshes. */
export const gearMaterial = () => MAT_SINGLE || (MAT_SINGLE = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.62,
  metalness: 0.14,
  envMapIntensity: 0.60,
}));

/**
 * 3-role PBR material tuple [matte, metal, accent] calibrated per 00_MASTER_3D_ART_DIRECTION.md
 * and 05_CHARACTER_SILHOUETTE_MATRIX.md (strictly < 0.88 idle luminance; zero idle bloom).
 */
export function gearMaterials() {
  if (!MATS_PBR) {
    MATS_PBR = [
      // Role 0: Matte fabric, knitwear, leather, matte plastic, rubber tires
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.84,
        metalness: 0.00,
        envMapIntensity: 0.35,
      }),
      // Role 1: Brushed aluminum, machined steel, brass hardware, server rails, scooter forks
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.34,
        metalness: 0.80,
        envMapIntensity: 0.85,
      }),
      // Role 2: Glossy screens, visor lenses, status LEDs, glass domes (idle emissive strictly < 0.88)
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.14,
        metalness: 0.12,
        envMapIntensity: 1.00,
        emissive: new THREE.Color(0x222830),
        emissiveIntensity: 0.45,
      }),
    ];
  }
  return MATS_PBR;
}

// ---- Sculpted non-boxy geometry helpers (zero raw BoxGeometry) ----
function rectShape(w, h) {
  const hw = w * 0.5, hh = h * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh);
  s.lineTo(hw, -hh);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.closePath();
  return s;
}

export function bevelBox(w = 1, h = 1, d = 1, bevel = 0.09) {
  const b = Math.min(bevel, w * 0.22, h * 0.22, d * 0.28);
  const iw = Math.max(0.02, w - b * 2);
  const ih = Math.max(0.02, h - b * 2);
  const id = Math.max(0.02, d - b * 2);
  const geo = new THREE.ExtrudeGeometry(rectShape(iw, ih), {
    depth: id,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.center();
  return geo;
}

export function bevelTrap(wBot = 1, wTop = 0.72, h = 1, d = 0.24, bevel = 0.05) {
  const b = Math.min(bevel, wBot * 0.18, wTop * 0.18, h * 0.18, d * 0.28);
  const wb = Math.max(0.02, wBot * 0.5 - b);
  const wt = Math.max(0.02, wTop * 0.5 - b);
  const hh = Math.max(0.02, h * 0.5 - b);
  const id = Math.max(0.02, d - b * 2);
  const s = new THREE.Shape();
  s.moveTo(-wb, -hh);
  s.lineTo(wb, -hh);
  s.lineTo(wt, hh);
  s.lineTo(-wt, hh);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.center();
  return geo;
}

export function latheProfile(pairs, segs = 10) {
  const pts = pairs.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  return geo;
}

function bladeShapeGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.lineTo(0.5, -0.22);
  s.lineTo(0.32, 0.28);
  s.lineTo(0, 0.5);
  s.lineTo(-0.32, 0.28);
  s.lineTo(-0.5, -0.22);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.08,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.center();
  return geo;
}

// Shared sculpted primitive library (reused across all slots; never disposed mid-session)
const BBOX = bevelBox(1, 1, 1, 0.10);
const BPLATE = bevelBox(1, 1, 1, 0.06);
const BTRAP = bevelTrap(1.0, 0.72, 1.0, 1.0, 0.08);
const BTRAP_WIDE = bevelTrap(0.76, 1.0, 1.0, 1.0, 0.08);
const SPH = new THREE.SphereGeometry(1, 8, 6);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
const TCYL = new THREE.CylinderGeometry(0.72, 1.0, 1, 8);
const TCYL_INV = new THREE.CylinderGeometry(1.0, 0.68, 1, 8);
const CONE = new THREE.ConeGeometry(1, 1, 8);
const CAP = new THREE.CapsuleGeometry(0.5, 0.8, 2, 6);
const TOR = new THREE.TorusGeometry(1, 0.20, 5, 10);
const TOR_THIN = new THREE.TorusGeometry(1, 0.11, 5, 10);
const HALF_TOR = new THREE.TorusGeometry(1, 0.14, 5, 8, Math.PI);
const JAW_TOR = new THREE.TorusGeometry(1, 0.24, 5, 10, Math.PI * 1.48);
const OCT = new THREE.OctahedronGeometry(0.09);
const BLADE = bladeShapeGeo();

// Bespoke sculpted lathe shells for crisp non-boxy silhouettes (lean browser triangle budget)
const DOME = latheProfile([
  [0.002, 0.00], [0.99, 0.00], [0.98, 0.32], [0.80, 0.72], [0.40, 0.96], [0.002, 1.00],
], 10);
const BERET_CROWN = latheProfile([
  [0.002, -0.22], [0.76, -0.22], [1.02, 0.08], [0.88, 0.56], [0.36, 0.92], [0.002, 1.00],
], 10);
const BEANIE_CROWN = latheProfile([
  [0.002, 0.00], [1.00, 0.00], [0.98, 0.38], [0.80, 0.78], [0.42, 0.98], [0.002, 1.00],
], 10);
const HELMET_SHELL = latheProfile([
  [0.002, -0.28], [0.94, -0.28], [1.02, 0.10], [0.96, 0.56], [0.64, 0.90], [0.002, 1.00],
], 10);
const FLATCAP_SHELL = latheProfile([
  [0.002, 0.00], [0.98, 0.00], [1.04, 0.40], [0.76, 0.84], [0.002, 1.00],
], 10);
const MUG_CUP = latheProfile([
  [0.002, -0.50], [0.84, -0.50], [0.98, -0.28], [1.00, 0.46], [0.86, 0.50], [0.002, 0.44],
], 10);
const PEN_BARREL = latheProfile([
  [0.002, -0.50], [0.74, -0.42], [1.00, 0.16], [0.80, 0.46], [0.002, 0.50],
], 8);
const LAMP_HEAD = latheProfile([
  [0.002, -0.50], [0.60, -0.50], [0.66, -0.05], [1.00, 0.34], [0.86, 0.50], [0.002, 0.45],
], 8);
const COLLAR_NECK = latheProfile([
  [0.002, -0.50], [1.00, -0.50], [0.92, 0.02], [0.96, 0.46], [0.002, 0.48],
], 10);

export const GEAR_PRIMS = Object.freeze({
  BBOX, BPLATE, BTRAP, BTRAP_WIDE, SPH, CYL, TCYL, TCYL_INV, CONE, CAP,
  TOR, TOR_THIN, HALF_TOR, JAW_TOR, OCT, BLADE,
  DOME, BERET_CROWN, BEANIE_CROWN, HELMET_SHELL, FLATCAP_SHELL, MUG_CUP, PEN_BARREL, LAMP_HEAD, COLLAR_NECK,
  bevelBox, bevelTrap, latheProfile,
});

// ---- Palette & shading helpers ----
const DARK = 0x252834;
const CHARCOAL = 0x1a1e28;
const WHITE = 0xf2f4f8;
const STEEL = 0xb8c2cc;
const GUNMETAL = 0x586274;
const BRASS = 0xe0b84c;
const COPPER = 0xc87d4b;
const SCREEN = 0x7dffb0;
const LEATHER = 0x4a3320;
const WOOD = 0x8b6a3e;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function shadeHex(hex, k) {
  return _c.set(hex).multiplyScalar(k).getHex();
}

/**
 * Builder context collecting sculpted parts into 3 PBR material role buckets [matte, metal, accent].
 * Every part stores its base linear color; vertical + directional-normal vertex AO is baked on finalize.
 */
function createCollector() {
  const buckets = [[], [], []];
  const ctx = {
    noAutoFit: false,
    geo: GEAR_PRIMS,
    ROLE: GEAR_ROLE,
    part(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, role = 0) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.deleteAttribute('uv');
      if (g.attributes.tangent) g.deleteAttribute('tangent');
      if (!g.attributes.normal) g.computeVertexNormals();
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
      g.applyMatrix4(_m);
      _c.set(color);
      const r = role === 1 ? 1 : role === 2 ? 2 : 0;
      g.userData._baseR = _c.r;
      g.userData._baseG = _c.g;
      g.userData._baseB = _c.b;
      g.userData._role = r;
      buckets[r].push(g);
    },
    matte(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
      ctx.part(geo, color, x, y, z, sx, sy, sz, rx, ry, rz, 0);
    },
    metal(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
      ctx.part(geo, color, x, y, z, sx, sy, sz, rx, ry, rz, 1);
    },
    accent(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
      ctx.part(geo, color, x, y, z, sx, sy, sz, rx, ry, rz, 2);
    },
    _buckets: buckets,
  };
  return ctx;
}

/** Bake vertical + surface-normal ambient occlusion into vertex colors across all parts in the collector. */
function bakeVertexAO(buckets) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (let r = 0; r < 3; r++) {
    for (const g of buckets[r]) {
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const spanY = Math.max(0.001, maxY - minY);
  for (let r = 0; r < 3; r++) {
    for (const g of buckets[r]) {
      const pos = g.attributes.position;
      const nrm = g.attributes.normal;
      const n = pos.count;
      const col = new Float32Array(n * 3);
      const br = g.userData._baseR;
      const bg = g.userData._baseG;
      const bb = g.userData._baseB;
      for (let i = 0; i < n; i++) {
        const tY = THREE.MathUtils.clamp((pos.getY(i) - minY) / spanY, 0, 1);
        const ny = nrm ? nrm.getY(i) : 0.2;
        const nFactor = ny * 0.5 + 0.5;
        let ao;
        if (r === 2) {
          // Accent screens / lenses stay crisp and bright without dark blotches
          ao = THREE.MathUtils.clamp(0.92 + 0.08 * nFactor, 0.90, 1.00);
        } else if (r === 1) {
          // Metal parts carry crisp bevel contrast
          ao = THREE.MathUtils.clamp(0.80 + 0.10 * tY + 0.12 * nFactor, 0.76, 1.00);
        } else {
          // Matte cloth / leather / plastic: 0.74 underside -> 1.00 crown/top bevel
          ao = THREE.MathUtils.clamp(0.74 + 0.14 * tY + 0.14 * nFactor, 0.72, 1.00);
        }
        col[i * 3] = br * ao;
        col[i * 3 + 1] = bg * ao;
        col[i * 3 + 2] = bb * ao;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
  }
}

function finalizeGeometry(buckets, multiGroup, slot, noAutoFit) {
  const totalParts = buckets[0].length + buckets[1].length + buckets[2].length;
  if (!totalParts) return null;

  bakeVertexAO(buckets);

  let out = null;
  if (multiGroup) {
    const presentGeos = [];
    const presentRoles = [];
    for (let r = 0; r < 3; r++) {
      if (!buckets[r].length) continue;
      const sub = buckets[r].length === 1 ? buckets[r][0] : mergeGeometries(buckets[r], false);
      if (buckets[r].length > 1) {
        for (const g of buckets[r]) g.dispose();
      }
      presentGeos.push(sub);
      presentRoles.push(r);
    }
    if (presentGeos.length === 1) {
      out = presentGeos[0];
      out.clearGroups();
      out.addGroup(0, out.attributes.position.count, presentRoles[0]);
    } else {
      out = mergeGeometries(presentGeos, true);
      for (const s of presentGeos) s.dispose();
      for (let i = 0; i < presentRoles.length; i++) {
        if (out.groups[i]) out.groups[i].materialIndex = presentRoles[i];
      }
    }
  } else {
    const flat = [...buckets[0], ...buckets[1], ...buckets[2]];
    out = flat.length === 1 ? flat[0] : mergeGeometries(flat, false);
    if (flat.length > 1) {
      for (const g of flat) g.dispose();
    }
  }

  if (out && !noAutoFit) {
    // Fit the 0.4-radius authoring frame to the ~2.2-unit KayKit / ProcRig skeleton bone proportions
    if (slot === 'hat') {
      out.scale(1.2, 1.2, 1.2);
      out.translate(0, 0.55, -0.05);
    } else if (slot === 'outfit') {
      out.scale(1.6, 1.6, 1.6);
    } else if (slot === 'prop' || slot === 'offhand' || slot === 'back') {
      out.scale(1.4, 1.4, 1.4);
    }
  }
  if (out) {
    out.computeBoundingBox();
    out.computeBoundingSphere();
  }
  return out;
}

// ============================================================================
// HATS — head-bone local (skull center ~ origin, top of skull ~ y 0.36, +Z front)
// All 18 core hats + 3 Batch 4-6 hats (headphones, earpiece, lanyard)
// ============================================================================
const HATS = {
  beret: (b, p) => {
    b.matte(BERET_CROWN, p[1], 0.06, 0.33, -0.01, 0.39, 0.16, 0.39, 0.06, 0, -0.14);
    b.matte(TOR_THIN, shadeHex(p[1], 0.72), 0.02, 0.29, 0, 0.32, 0.32, 0.36, Math.PI / 2, 0, -0.08);
    b.matte(TCYL, shadeHex(p[1], 0.8), 0.09, 0.49, -0.01, 0.04, 0.07, 0.04, 0, 0, -0.2);
    b.metal(BPLATE, 0x1a2234, 0.22, 0.38, 0.31, 0.17, 0.17, 0.035, -0.08, 0.28, -0.08);
    const tiles = [
      [0.185, 0.415, p[0]],
      [0.255, 0.415, WHITE],
      [0.185, 0.345, p[1]],
      [0.255, 0.345, p[0]],
    ];
    for (const [x, y, col] of tiles) {
      b.accent(BPLATE, col, x, y, 0.335, 0.052, 0.052, 0.02, -0.08, 0.28, -0.08);
    }
  },
  hardhat: (b) => {
    b.matte(DOME, 0xffd23f, 0, 0.27, 0, 0.41, 0.34, 0.42);
    b.matte(TCYL, 0xe8b92a, 0, 0.28, 0.06, 0.48, 0.045, 0.50);
    b.matte(BTRAP, 0xffd23f, 0, 0.28, 0.44, 0.42, 0.04, 0.24, 0.08, 0, 0);
    b.matte(BPLATE, 0xffdf6b, 0, 0.52, -0.01, 0.08, 0.09, 0.44);
    b.matte(BPLATE, 0xe8b92a, -0.14, 0.48, -0.01, 0.035, 0.055, 0.38, 0, 0, 0.35);
    b.matte(BPLATE, 0xe8b92a, 0.14, 0.48, -0.01, 0.035, 0.055, 0.38, 0, 0, -0.35);
    b.metal(BPLATE, STEEL, 0, 0.40, 0.40, 0.12, 0.09, 0.035);
    b.accent(SPH, 0x7ed957, 0, 0.41, 0.42, 0.025);
  },
  headlamp: (b) => {
    b.matte(TOR_THIN, 0x424a56, 0, 0.22, 0, 0.37, 0.37, 0.55, Math.PI / 2);
    b.matte(HALF_TOR, 0x424a56, 0, 0.22, 0, 0.36, 0.36, 0.32, 0, Math.PI / 2);
    b.metal(LAMP_HEAD, STEEL, 0, 0.27, 0.38, 0.11, 0.13, 0.11, Math.PI / 2);
    b.metal(TOR_THIN, GUNMETAL, 0, 0.27, 0.43, 0.11, 0.11, 0.16);
    b.accent(SPH, 0xfff3a0, 0, 0.27, 0.435, 0.088, 0.088, 0.045);
    b.matte(BBOX, DARK, -0.34, 0.23, 0.04, 0.07, 0.11, 0.16);
    b.accent(BPLATE, 0x39c2ff, -0.38, 0.24, 0.04, 0.015, 0.06, 0.09);
  },
  visor: (b, p) => {
    b.metal(TOR_THIN, p[1], 0, 0.21, 0, 0.38, 0.38, 0.48, Math.PI / 2);
    b.metal(BBOX, GUNMETAL, -0.36, 0.19, 0.12, 0.07, 0.10, 0.16);
    b.metal(BBOX, GUNMETAL, 0.36, 0.19, 0.12, 0.07, 0.10, 0.16);
    b.accent(BTRAP, 0x66ccff, 0, 0.16, 0.39, 0.56, 0.17, 0.14, 0.14, 0, 0);
    b.metal(BPLATE, STEEL, 0, 0.24, 0.39, 0.54, 0.032, 0.12);
    b.accent(BPLATE, p[0], 0.18, 0.16, 0.46, 0.12, 0.03, 0.02);
  },
  mask: (b, p) => {
    b.matte(BTRAP, CHARCOAL, 0, -0.05, 0.32, 0.52, 0.23, 0.16, -0.1, 0, 0);
    b.metal(TCYL, GUNMETAL, -0.18, -0.08, 0.39, 0.075, 0.08, 0.075, Math.PI / 2, 0, 0.25);
    b.metal(TCYL, GUNMETAL, 0.18, -0.08, 0.39, 0.075, 0.08, 0.075, Math.PI / 2, 0, -0.25);
    b.matte(TOR_THIN, DARK, 0, 0.22, 0, 0.38, 0.38, 0.52, Math.PI / 2);
    b.accent(BPLATE, p[1] || 0xb084ff, 0.16, 0.19, 0.37, 0.22, 0.048, 0.035, 0, 0.22, 0.24);
    b.matte(BTRAP, CHARCOAL, 0, 0.14, -0.36, 0.14, 0.32, 0.06, 0.25, 0, 0.18);
  },
  glasses: (b, p) => {
    b.metal(TOR_THIN, STEEL, -0.15, 0.09, 0.37, 0.125, 0.125, 0.125);
    b.metal(TOR_THIN, STEEL, 0.15, 0.09, 0.37, 0.125, 0.125, 0.125);
    b.metal(HALF_TOR, STEEL, 0, 0.11, 0.37, 0.045, 0.045, 0.05);
    b.metal(BPLATE, GUNMETAL, -0.28, 0.10, 0.19, 0.025, 0.025, 0.36);
    b.metal(BPLATE, GUNMETAL, 0.28, 0.10, 0.19, 0.025, 0.025, 0.36);
    b.accent(CYL, p[0] || 0x8ee8ff, -0.15, 0.09, 0.365, 0.105, 0.014, 0.105, Math.PI / 2);
    b.accent(CYL, p[0] || 0x8ee8ff, 0.15, 0.09, 0.365, 0.105, 0.014, 0.105, Math.PI / 2);
  },
  cap: (b, p) => {
    b.matte(DOME, p[0], 0, 0.27, 0, 0.41, 0.29, 0.41);
    b.matte(TCYL_INV, shadeHex(p[0], 0.85), 0, 0.48, -0.02, 0.44, 0.14, 0.43);
    b.matte(BTRAP, CHARCOAL, 0, 0.29, 0.42, 0.48, 0.042, 0.30, 0.12, 0, 0);
    b.metal(TOR_THIN, BRASS, 0, 0.34, 0.02, 0.40, 0.40, 0.22, Math.PI / 2);
    b.metal(BTRAP_WIDE, BRASS, 0, 0.44, 0.40, 0.14, 0.12, 0.04);
    b.accent(SPH, 0xfff3a0, 0, 0.44, 0.42, 0.028);
  },
  bandana: (b, p) => {
    b.matte(DOME, p[1], 0, 0.24, 0, 0.39, 0.22, 0.39);
    b.matte(TOR, p[1], 0, 0.22, 0, 0.38, 0.38, 0.48, Math.PI / 2);
    b.matte(TOR_THIN, p[0], 0, 0.24, 0.02, 0.40, 0.40, 0.25, Math.PI / 2);
    b.matte(CAP, p[1], -0.37, 0.21, -0.12, 0.10, 0.10, 0.10, 0, 0, 0.4);
    b.matte(BTRAP, p[1], -0.45, 0.15, -0.22, 0.12, 0.26, 0.04, 0.22, 0.45, 0.55);
    b.matte(BTRAP, shadeHex(p[1], 0.88), -0.42, 0.08, -0.18, 0.10, 0.22, 0.04, -0.15, 0.35, 0.35);
  },
  helmet: (b, p) => {
    b.matte(HELMET_SHELL, p[0], 0, 0.19, 0, 0.45, 0.42, 0.46);
    b.matte(BTRAP, 0x222a33, 0, 0.01, 0.36, 0.46, 0.14, 0.22, 0.15, 0, 0);
    b.accent(BTRAP, 0x38d0ff, 0, 0.18, 0.40, 0.54, 0.20, 0.16, -0.06, 0, 0);
    b.matte(BPLATE, WHITE, 0, 0.47, 0.02, 0.09, 0.10, 0.52);
    b.metal(CYL, STEEL, -0.42, 0.17, 0.10, 0.065, 0.04, 0.065, 0, 0, Math.PI / 2);
    b.metal(CYL, STEEL, 0.42, 0.17, 0.10, 0.065, 0.04, 0.065, 0, 0, Math.PI / 2);
  },
  goggles: (b, p) => {
    b.matte(TOR_THIN, 0x2e3640, 0, 0.22, 0, 0.39, 0.39, 0.52, Math.PI / 2);
    b.metal(TCYL, BRASS, -0.15, 0.28, 0.36, 0.135, 0.12, 0.135, Math.PI / 2);
    b.metal(TCYL, BRASS, 0.15, 0.28, 0.36, 0.135, 0.12, 0.135, Math.PI / 2);
    b.metal(TOR_THIN, COPPER, -0.15, 0.28, 0.42, 0.13, 0.13, 0.15);
    b.metal(TOR_THIN, COPPER, 0.15, 0.28, 0.42, 0.13, 0.13, 0.15);
    b.metal(BPLATE, BRASS, 0, 0.28, 0.37, 0.10, 0.04, 0.04);
    b.accent(SPH, p[1] || 0x00bcd4, -0.15, 0.28, 0.42, 0.105, 0.105, 0.055);
    b.accent(SPH, p[1] || 0x00bcd4, 0.15, 0.28, 0.42, 0.105, 0.105, 0.055);
  },
  headset: (b, p) => {
    b.metal(HALF_TOR, STEEL, 0, 0.08, 0, 0.44, 0.44, 0.34, 0, Math.PI / 2);
    b.matte(HALF_TOR, 0x262c36, 0, 0.10, 0, 0.41, 0.41, 0.44, 0, Math.PI / 2);
    b.matte(CAP, 0x2b323e, -0.42, 0.02, 0, 0.14, 0.16, 0.17);
    b.matte(CAP, 0x2b323e, 0.42, 0.02, 0, 0.14, 0.16, 0.17);
    b.metal(TOR_THIN, STEEL, -0.45, 0.02, 0, 0.12, 0.14, 0.10, 0, Math.PI / 2);
    b.metal(TOR_THIN, STEEL, 0.45, 0.02, 0, 0.12, 0.14, 0.10, 0, Math.PI / 2);
    b.accent(TOR_THIN, p[0] || 0x39c2ff, -0.47, 0.02, 0, 0.09, 0.11, 0.08, 0, Math.PI / 2);
    b.accent(TOR_THIN, p[0] || 0x39c2ff, 0.47, 0.02, 0, 0.09, 0.11, 0.08, 0, Math.PI / 2);
    b.metal(TCYL, GUNMETAL, 0.34, -0.10, 0.24, 0.022, 0.32, 0.022, 1.05, 0, -0.22);
    b.accent(SPH, 0xff4fa3, 0.21, -0.19, 0.39, 0.042);
  },
  beanie: (b, p) => {
    b.matte(BEANIE_CROWN, p[0], 0, 0.22, -0.04, 0.42, 0.39, 0.43, -0.16, 0, 0);
    b.matte(TOR, p[1], 0, 0.24, 0, 0.39, 0.39, 0.44, Math.PI / 2);
    b.matte(SPH, p[1], 0, 0.62, -0.10, 0.12);
    b.matte(SPH, WHITE, 0.04, 0.65, -0.08, 0.065);
    b.metal(BPLATE, STEEL, 0.22, 0.24, 0.37, 0.09, 0.055, 0.025, 0, 0.45, 0);
  },
  headband: (b, p) => {
    b.matte(TOR, p[0], 0, 0.22, 0, 0.38, 0.38, 0.48, Math.PI / 2);
    b.matte(TOR_THIN, WHITE, 0, 0.22, 0.005, 0.405, 0.405, 0.26, Math.PI / 2);
    b.accent(BPLATE, WHITE, 0, 0.22, 0.415, 0.14, 0.085, 0.025);
    b.matte(BTRAP, p[0], -0.10, 0.14, -0.43, 0.09, 0.22, 0.035, 0.35, -0.25, 0.25);
    b.matte(BTRAP, p[0], 0.10, 0.14, -0.43, 0.09, 0.22, 0.035, 0.35, 0.25, -0.25);
  },
  snapback: (b, p) => {
    b.matte(DOME, p[0], 0, 0.27, 0, 0.40, 0.28, 0.40);
    b.metal(SPH, STEEL, 0, 0.56, 0, 0.042);
    b.matte(BPLATE, p[1], 0, 0.29, 0.44, 0.46, 0.038, 0.30);
    b.matte(BPLATE, shadeHex(p[1], 0.72), 0, 0.275, 0.44, 0.44, 0.02, 0.28);
    b.matte(HALF_TOR, p[1], 0, 0.29, -0.24, 0.20, 0.20, 0.18, Math.PI / 2, 0, Math.PI);
    b.accent(BPLATE, WHITE, 0, 0.40, 0.37, 0.14, 0.10, 0.028);
  },
  bun: (b, p) => {
    b.matte(DOME, p[0], 0, 0.22, -0.02, 0.39, 0.24, 0.39);
    b.matte(BEANIE_CROWN, p[0], 0, 0.44, -0.14, 0.22, 0.22, 0.22, -0.2, 0, 0);
    b.matte(TOR, p[1], 0, 0.45, -0.14, 0.20, 0.20, 0.24, Math.PI / 2);
    b.metal(TCYL, BRASS, 0.0, 0.52, -0.14, 0.018, 0.56, 0.018, 0, 0, 1.15);
    b.accent(SPH, p[1], 0.27, 0.62, -0.14, 0.048);
    b.metal(BPLATE, BRASS, 0.19, 0.34, 0.25, 0.12, 0.045, 0.025, 0, 0.6, -0.2);
  },
  monocle: (b) => {
    b.matte(DOME, 0x3a3a46, 0, 0.28, -0.02, 0.36, 0.16, 0.37, -0.06, 0, 0.08);
    b.metal(TOR_THIN, BRASS, 0.16, 0.09, 0.39, 0.14, 0.14, 0.14);
    b.accent(CYL, 0xb8f0ff, 0.16, 0.09, 0.385, 0.12, 0.014, 0.12, Math.PI / 2);
    b.metal(TCYL, BRASS, 0.30, -0.12, 0.37, 0.012, 0.36, 0.012, 0.08, 0, 0.1);
    b.metal(SPH, BRASS, 0.31, -0.02, 0.38, 0.022);
    b.metal(SPH, BRASS, 0.33, -0.22, 0.36, 0.022);
  },
  flatcap: (b, p) => {
    b.matte(FLATCAP_SHELL, p[0], 0.02, 0.29, 0.03, 0.43, 0.18, 0.45, 0.10, 0, -0.05);
    b.matte(BTRAP, shadeHex(p[0], 0.72), 0.02, 0.30, 0.40, 0.40, 0.036, 0.24, 0.14, 0, 0);
    b.matte(TOR_THIN, LEATHER, 0.01, 0.29, 0.01, 0.39, 0.39, 0.26, Math.PI / 2);
    b.metal(SPH, COPPER, 0.02, 0.48, 0.02, 0.038);
  },
  sleepmask: (b, p) => {
    b.matte(TOR_THIN, 0x2c3252, 0, 0.22, 0, 0.38, 0.38, 0.42, Math.PI / 2);
    b.matte(BTRAP, 0x39406b, 0, 0.32, 0.27, 0.50, 0.20, 0.12, -0.52, 0, 0);
    b.matte(CAP, 0x454e82, -0.12, 0.33, 0.32, 0.10, 0.09, 0.07, -0.52, 0, Math.PI / 2);
    b.matte(CAP, 0x454e82, 0.12, 0.33, 0.32, 0.10, 0.09, 0.07, -0.52, 0, Math.PI / 2);
    b.accent(BPLATE, p[1], -0.12, 0.34, 0.36, 0.08, 0.024, 0.02, -0.52, 0, 0.15);
    b.accent(BPLATE, p[1], 0.12, 0.34, 0.36, 0.08, 0.024, 0.02, -0.52, 0, -0.15);
    b.metal(TCYL, GUNMETAL, 0.34, 0.34, 0.10, 0.024, 0.22, 0.024);
    b.accent(SPH, 0xff5252, 0.34, 0.47, 0.10, 0.048);
  },
  // Batch 4-6 extended hats
  headphones: (b, p) => {
    b.matte(HALF_TOR, 0x242038, 0, 0.10, 0, 0.45, 0.45, 0.48, 0, Math.PI / 2);
    b.metal(HALF_TOR, STEEL, 0, 0.09, 0, 0.43, 0.43, 0.26, 0, Math.PI / 2);
    b.matte(CYL, p[0], -0.44, 0.02, 0, 0.18, 0.12, 0.18, 0, 0, Math.PI / 2);
    b.matte(CYL, p[0], 0.44, 0.02, 0, 0.18, 0.12, 0.18, 0, 0, Math.PI / 2);
    b.accent(TOR_THIN, p[1], -0.50, 0.02, 0, 0.13, 0.13, 0.10, 0, Math.PI / 2);
    b.accent(TOR_THIN, p[1], 0.50, 0.02, 0, 0.13, 0.13, 0.10, 0, Math.PI / 2);
  },
  earpiece: (b, p) => {
    b.metal(HALF_TOR, GUNMETAL, 0.39, 0.05, 0.02, 0.12, 0.12, 0.10, 0, Math.PI / 2);
    b.metal(BPLATE, 0x404854, 0.39, 0.01, 0.14, 0.045, 0.06, 0.24, 0, -0.25, 0);
    b.accent(SPH, p[0] || 0xe0447c, 0.36, 0.01, 0.26, 0.036);
  },
  lanyard: (b, p) => {
    // Sleek overhead corporate/network crest band with twin link-status blades
    b.matte(TOR_THIN, p[1] || DARK, 0, 0.23, 0, 0.38, 0.38, 0.40, Math.PI / 2);
    b.metal(BPLATE, STEEL, 0, 0.25, 0.38, 0.22, 0.08, 0.04);
    b.accent(BPLATE, p[0], 0, 0.25, 0.405, 0.16, 0.045, 0.02);
    b.metal(TCYL, GUNMETAL, -0.24, 0.44, -0.06, 0.024, 0.32, 0.024, -0.15, 0, 0.24);
    b.metal(TCYL, GUNMETAL, 0.24, 0.44, -0.06, 0.024, 0.32, 0.024, -0.15, 0, -0.24);
    b.accent(SPH, p[0], -0.28, 0.59, -0.09, 0.036);
    b.accent(SPH, p[0], 0.28, 0.59, -0.09, 0.036);
  },
};

// ============================================================================
// HELD PROPS — handslot.r local, built along +Y from grip (0, 0, 0)
// All 18 core props + 11 Batch 4-6 props (29 total)
// ============================================================================
const PROPS = {
  stylus: (b, p) => {
    b.matte(CAP, p[1], 0, -0.04, 0, 0.095, 0.09, 0.095);
    b.metal(PEN_BARREL, STEEL, 0, 0.32, 0, 0.056, 0.60, 0.056);
    b.matte(TCYL, p[0], 0, 0.22, 0, 0.062, 0.26, 0.062);
    b.accent(BPLATE, p[1], 0, 0.34, 0.058, 0.036, 0.11, 0.024);
    b.metal(TOR_THIN, STEEL, 0, 0.56, 0, 0.064, 0.064, 0.08, Math.PI / 2);
    b.accent(CONE, 0x7ee8ff, 0, 0.69, 0, 0.048, 0.16, 0.048);
  },
  database: (b, p) => {
    b.metal(TCYL, GUNMETAL, 0, 0.14, 0, 0.055, 0.36, 0.055);
    b.metal(SPH, STEEL, 0, -0.05, 0, 0.072);
    for (let i = 0; i < 3; i++) {
      const y = 0.28 + i * 0.20;
      b.metal(TCYL, i % 2 ? 0x8ea4b2 : STEEL, 0, y, 0, 0.26, 0.11, 0.26);
      b.matte(CYL, DARK, 0, y + 0.08, 0, 0.21, 0.06, 0.21);
      b.accent(TOR_THIN, p[1], 0, y + 0.03, 0, 0.265, 0.265, 0.20, Math.PI / 2);
    }
    b.metal(BPLATE, STEEL, 0, 0.78, 0, 0.18, 0.06, 0.18);
    b.accent(SPH, p[1], 0, 0.83, 0, 0.048);
  },
  wrench: (b) => {
    b.matte(CAP, 0xd13b2f, 0, 0.06, 0, 0.09, 0.18, 0.09);
    b.metal(BPLATE, STEEL, 0, 0.42, 0, 0.085, 0.52, 0.045);
    b.metal(CYL, GUNMETAL, 0.05, 0.64, 0, 0.048, 0.05, 0.048, 0, 0, Math.PI / 2);
    b.metal(JAW_TOR, 0xc4d0dc, 0, 0.78, 0, 0.15, 0.15, 0.16, 0, 0, -Math.PI * 0.24);
    b.metal(BTRAP, STEEL, -0.10, 0.84, 0, 0.08, 0.10, 0.07, 0, 0, 0.4);
    b.accent(SPH, 0x39c2ff, 0, 0.78, 0, 0.055);
  },
  magnifier: (b, p) => {
    b.matte(PEN_BARREL, WOOD, 0, 0.16, 0, 0.052, 0.34, 0.052);
    b.metal(CYL, BRASS, 0, 0.35, 0, 0.062, 0.06, 0.062);
    b.metal(TOR, BRASS, 0, 0.63, 0, 0.24, 0.24, 0.22);
    b.metal(BPLATE, GUNMETAL, -0.26, 0.56, 0, 0.05, 0.34, 0.04);
    b.accent(SPH, 0x66ccff, 0, 0.63, 0, 0.21, 0.21, 0.04);
    b.accent(SPH, p[0] || 0xff9800, 0, 0.88, 0, 0.042);
  },
  dagger: (b, p) => {
    b.matte(TCYL, DARK, 0, 0.02, 0, 0.046, 0.18, 0.046);
    b.metal(SPH, GUNMETAL, 0, -0.08, 0, 0.052);
    b.metal(BTRAP, GUNMETAL, 0, 0.15, 0, 0.25, 0.065, 0.085);
    b.accent(SPH, p[1] || 0xb084ff, 0, 0.15, 0.04, 0.036);
    b.metal(BLADE, 0x8a96a6, 0, 0.49, 0, 0.13, 0.62, 0.055);
    b.accent(BPLATE, p[1] || 0xb084ff, 0, 0.46, 0, 0.028, 0.46, 0.062);
  },
  chart: (b, p) => {
    b.matte(TCYL, DARK, 0, 0.06, 0, 0.048, 0.18, 0.048);
    b.metal(BPLATE, STEEL, 0, 0.44, 0, 0.52, 0.50, 0.045);
    b.matte(BPLATE, 0x16222c, 0, 0.44, 0.022, 0.44, 0.42, 0.018);
    b.accent(BBOX, p[0], -0.14, 0.34, 0.04, 0.095, 0.18, 0.032);
    b.accent(BBOX, p[1], 0.0, 0.41, 0.04, 0.095, 0.32, 0.032);
    b.accent(BBOX, 0x00d4aa, 0.14, 0.47, 0.04, 0.095, 0.44, 0.032);
    b.accent(TCYL, 0x7dffb0, 0, 0.58, 0.055, 0.018, 0.36, 0.018, 0, 0, -1.12);
  },
  flashlight: (b) => {
    b.matte(TCYL, 0x232a35, 0, 0.24, 0, 0.075, 0.38, 0.075);
    b.metal(TOR_THIN, GUNMETAL, 0, 0.16, 0, 0.08, 0.08, 0.10, Math.PI / 2);
    b.metal(TOR_THIN, GUNMETAL, 0, 0.32, 0, 0.08, 0.08, 0.10, Math.PI / 2);
    b.metal(BPLATE, BRASS, 0, 0.38, 0.078, 0.035, 0.065, 0.028);
    b.metal(LAMP_HEAD, 0x3a4656, 0, 0.58, 0, 0.14, 0.22, 0.14);
    b.accent(CYL, 0xfff3a0, 0, 0.69, 0, 0.115, 0.025, 0.115);
  },
  broom: (b, p) => {
    b.matte(TCYL, WOOD, 0, 0.48, 0, 0.04, 0.96, 0.04);
    b.metal(TCYL_INV, STEEL, 0, 0.98, 0, 0.075, 0.14, 0.075);
    b.matte(BPLATE, p[1], 0, 1.07, 0, 0.29, 0.065, 0.14);
    b.matte(BTRAP_WIDE, 0xe0c27a, 0, 1.24, 0, 0.34, 0.28, 0.14);
    b.matte(BTRAP_WIDE, 0xd4b062, -0.10, 1.25, 0.02, 0.12, 0.26, 0.10, 0, 0, 0.12);
    b.matte(BTRAP_WIDE, 0xd4b062, 0.10, 1.25, -0.02, 0.12, 0.26, 0.10, 0, 0, -0.12);
  },
  box: (b) => {
    b.matte(BBOX, 0xc89b5e, 0, 0.30, 0, 0.50, 0.40, 0.40);
    b.matte(BPLATE, 0xe8d3a5, 0, 0.30, 0, 0.515, 0.075, 0.415);
    b.matte(BPLATE, 0xe8d3a5, 0, 0.30, 0, 0.075, 0.415, 0.415);
    b.metal(BBOX, STEEL, -0.23, 0.48, 0.18, 0.07, 0.07, 0.07);
    b.metal(BBOX, STEEL, 0.23, 0.48, 0.18, 0.07, 0.07, 0.07);
    b.accent(BPLATE, 0xff5252, 0.10, 0.51, 0.06, 0.16, 0.025, 0.12);
    b.matte(BPLATE, WHITE, -0.10, 0.51, -0.04, 0.14, 0.02, 0.11);
  },
  solder: (b, p) => {
    b.matte(PEN_BARREL, 0x232a35, 0, 0.18, 0, 0.066, 0.34, 0.066);
    b.matte(TOR_THIN, p[1] || 0x00bcd4, 0, 0.32, 0, 0.068, 0.068, 0.10, Math.PI / 2);
    b.metal(TCYL, STEEL, 0, 0.52, 0, 0.032, 0.32, 0.032);
    b.metal(TOR_THIN, COPPER, 0, 0.44, 0, 0.054, 0.054, 0.07, Math.PI / 2);
    b.metal(TOR_THIN, COPPER, 0, 0.50, 0, 0.048, 0.048, 0.07, Math.PI / 2);
    b.accent(CONE, 0xff6a00, 0, 0.74, 0, 0.042, 0.14, 0.042);
  },
  laptop: (b, p) => {
    b.metal(BPLATE, 0x6c7886, 0, 0.10, 0.18, 0.56, 0.042, 0.40);
    b.matte(BPLATE, 0x1e242c, 0, 0.122, 0.16, 0.46, 0.015, 0.26);
    b.metal(CYL, GUNMETAL, 0, 0.11, -0.01, 0.025, 0.46, 0.025, 0, 0, Math.PI / 2);
    b.metal(BPLATE, 0x7c8794, 0, 0.32, -0.02, 0.56, 0.40, 0.038, -0.16, 0, 0);
    b.accent(BPLATE, SCREEN, 0, 0.32, 0.004, 0.48, 0.32, 0.014, -0.16, 0, 0);
    b.accent(SPH, p[1], 0, 0.33, -0.045, 0.055, 0.055, 0.02);
  },
  phone: (b, p) => {
    b.matte(TCYL, DARK, 0, 0.04, 0, 0.045, 0.14, 0.045);
    b.metal(BPLATE, 0x9aa6b4, 0, 0.34, 0, 0.28, 0.52, 0.044);
    b.accent(BPLATE, p[0], 0, 0.34, 0.024, 0.23, 0.44, 0.014);
    b.metal(BBOX, 0x2c323c, -0.06, 0.48, -0.028, 0.09, 0.11, 0.022);
    b.accent(SPH, WHITE, -0.06, 0.50, -0.04, 0.022);
    b.accent(SPH, 0xff4fa3, 0.13, 0.58, 0.03, 0.048);
  },
  stopwatch: (b) => {
    b.metal(CYL, 0xcad4de, 0, 0.32, 0, 0.26, 0.065, 0.26, Math.PI / 2);
    b.metal(TOR_THIN, STEEL, 0, 0.32, 0.02, 0.26, 0.26, 0.18);
    b.matte(CYL, WHITE, 0, 0.32, 0.036, 0.21, 0.018, 0.21, Math.PI / 2);
    b.matte(BPLATE, CHARCOAL, 0.03, 0.37, 0.05, 0.026, 0.12, 0.014, 0, 0, -0.35);
    b.accent(HALF_TOR, 0xffb300, 0, 0.32, 0.045, 0.18, 0.18, 0.08);
    b.accent(TCYL, 0xff3b3b, 0, 0.62, 0, 0.052, 0.085, 0.052);
    b.metal(TCYL, STEEL, -0.18, 0.54, 0, 0.032, 0.06, 0.032, 0, 0, 0.62);
    b.metal(TCYL, STEEL, 0.18, 0.54, 0, 0.032, 0.06, 0.032, 0, 0, -0.62);
  },
  usb: (b, p) => {
    b.matte(BTRAP, p[0], 0, 0.22, 0, 0.22, 0.38, 0.09);
    b.metal(BPLATE, STEEL, -0.11, 0.22, 0, 0.035, 0.30, 0.075);
    b.metal(BPLATE, STEEL, 0.11, 0.22, 0, 0.035, 0.30, 0.075);
    b.accent(BPLATE, 0x5c7cfa, 0, 0.24, 0.05, 0.075, 0.22, 0.02);
    b.metal(BBOX, STEEL, 0, 0.54, 0, 0.14, 0.26, 0.052);
    b.matte(BPLATE, DARK, -0.03, 0.58, 0.026, 0.03, 0.045, 0.012);
    b.matte(BPLATE, DARK, 0.03, 0.58, 0.026, 0.03, 0.045, 0.012);
  },
  clipboard: (b, p) => {
    b.matte(BPLATE, WOOD, 0, 0.40, 0, 0.44, 0.58, 0.038);
    b.matte(BPLATE, WHITE, 0, 0.38, 0.025, 0.36, 0.46, 0.016);
    b.accent(BPLATE, p[1] || 0xf7a072, -0.03, 0.46, 0.036, 0.22, 0.03, 0.01);
    b.matte(BPLATE, 0x9aa4b2, -0.02, 0.38, 0.036, 0.24, 0.022, 0.01);
    b.matte(BPLATE, 0x9aa4b2, -0.04, 0.30, 0.036, 0.20, 0.022, 0.01);
    b.metal(BBOX, BRASS, 0, 0.69, 0.036, 0.16, 0.065, 0.032);
    b.metal(HALF_TOR, BRASS, 0, 0.72, 0.036, 0.055, 0.055, 0.05);
  },
  redpen: (b) => {
    b.matte(PEN_BARREL, 0xd63830, 0, 0.32, 0, 0.056, 0.58, 0.056);
    b.metal(TOR_THIN, BRASS, 0, 0.46, 0, 0.062, 0.062, 0.08, Math.PI / 2);
    b.metal(BPLATE, BRASS, 0.058, 0.36, 0, 0.018, 0.22, 0.025);
    b.metal(TCYL, DARK, 0, 0.62, 0, 0.048, 0.08, 0.048);
    b.metal(BLADE, BRASS, 0, 0.74, 0, 0.072, 0.18, 0.034);
    b.accent(SPH, 0xff5252, 0, 0.84, 0, 0.036);
  },
  mug: (b) => {
    b.matte(MUG_CUP, WHITE, 0, 0.28, 0, 0.21, 0.32, 0.21);
    b.metal(TOR_THIN, BRASS, 0, 0.13, 0, 0.185, 0.185, 0.12, Math.PI / 2);
    b.matte(HALF_TOR, WHITE, 0.19, 0.28, 0, 0.105, 0.105, 0.12, 0, 0, -Math.PI / 2);
    b.accent(CYL, 0xd99b4e, 0, 0.43, 0, 0.175, 0.02, 0.175);
    b.matte(SPH, 0xf6efe6, 0.03, 0.62, 0, 0.058);
    b.matte(SPH, 0xf6efe6, -0.04, 0.76, 0.02, 0.045);
  },
  pager: (b) => {
    b.matte(BBOX, 0x222630, 0, 0.28, 0, 0.32, 0.22, 0.095);
    b.metal(BPLATE, STEEL, 0, 0.28, -0.055, 0.14, 0.16, 0.024);
    b.accent(BPLATE, SCREEN, 0, 0.31, 0.05, 0.23, 0.095, 0.014);
    b.accent(BPLATE, 0xff3b52, 0.09, 0.21, 0.05, 0.06, 0.035, 0.016);
    b.metal(TCYL, GUNMETAL, -0.10, 0.48, 0, 0.024, 0.22, 0.024);
    b.accent(SPH, 0xff5252, -0.10, 0.61, 0, 0.04);
  },
  // Batch 4-6 extended props
  briefcase: (b, p) => {
    b.metal(HALF_TOR, GUNMETAL, 0, 0.08, 0, 0.12, 0.09, 0.08);
    b.matte(BBOX, 0x262d3a, 0, 0.36, 0, 0.56, 0.42, 0.14);
    b.metal(BBOX, BRASS, -0.25, 0.54, 0, 0.08, 0.08, 0.155);
    b.metal(BBOX, BRASS, 0.25, 0.54, 0, 0.08, 0.08, 0.155);
    b.metal(BBOX, BRASS, -0.14, 0.16, 0.072, 0.06, 0.045, 0.024);
    b.metal(BBOX, BRASS, 0.14, 0.16, 0.072, 0.06, 0.045, 0.024);
    b.accent(BPLATE, p[1] || 0xf4e8c1, 0, 0.36, 0.074, 0.24, 0.06, 0.015);
  },
  lanyard: (b, p) => {
    b.metal(CYL, STEEL, 0, 0.08, 0, 0.08, 0.05, 0.08, Math.PI / 2);
    b.matte(TCYL, p[0], 0, 0.24, 0, 0.022, 0.26, 0.022);
    b.metal(BPLATE, STEEL, 0, 0.50, 0, 0.28, 0.36, 0.036);
    b.accent(BPLATE, p[0], 0, 0.50, 0.02, 0.22, 0.28, 0.014);
    b.matte(BPLATE, WHITE, 0, 0.55, 0.03, 0.11, 0.11, 0.01);
  },
  tablet: (b, p) => {
    b.matte(TCYL, DARK, 0, 0.05, 0, 0.045, 0.14, 0.045);
    b.metal(BPLATE, 0xc4ced8, 0, 0.38, 0, 0.46, 0.56, 0.042);
    b.accent(BPLATE, p[0] || 0x35e0c0, 0, 0.38, 0.024, 0.38, 0.48, 0.014);
    b.accent(BBOX, WHITE, -0.16, 0.58, 0.036, 0.045, 0.045, 0.02);
    b.accent(BBOX, WHITE, 0.16, 0.58, 0.036, 0.045, 0.045, 0.02);
  },
  joystick: (b, p) => {
    b.matte(BTRAP, 0x241e38, 0, 0.20, 0, 0.44, 0.22, 0.30);
    b.metal(TCYL, STEEL, -0.08, 0.42, 0, 0.028, 0.28, 0.028);
    b.accent(SPH, p[0] || 0x9b6bff, -0.08, 0.58, 0, 0.085);
    b.accent(CYL, p[1] || 0x7cf888, 0.10, 0.32, 0.06, 0.048, 0.03, 0.048);
    b.accent(CYL, 0xff4fa3, 0.14, 0.32, -0.05, 0.048, 0.03, 0.048);
  },
  hammer: (b, p) => {
    b.matte(TCYL, 0x242a33, 0, 0.10, 0, 0.055, 0.26, 0.055);
    b.metal(TCYL, STEEL, 0, 0.42, 0, 0.046, 0.56, 0.046);
    b.metal(BTRAP, 0x9aa8b8, 0, 0.72, 0, 0.50, 0.26, 0.26);
    b.accent(BPLATE, p[1] || 0xe04a48, -0.255, 0.72, 0, 0.03, 0.20, 0.20);
    b.accent(BPLATE, p[1] || 0xe04a48, 0.255, 0.72, 0, 0.03, 0.20, 0.20);
  },
  calculator: (b, p) => {
    b.metal(BTRAP, 0x7c8a98, 0, 0.34, 0, 0.42, 0.50, 0.12);
    b.accent(BPLATE, 0x2ecc71, 0, 0.50, 0.065, 0.32, 0.10, 0.016);
    for (let r = 0; r < 2; r++) {
      for (let c = -1; c <= 1; c++) {
        b.metal(BBOX, (r === 0 && c === 1) ? BRASS : WHITE, c * 0.10, 0.24 + r * 0.11, 0.065, 0.072, 0.072, 0.028);
      }
    }
    b.matte(BPLATE, WHITE, 0, 0.65, 0, 0.22, 0.16, 0.018, 0.22, 0, 0);
  },
  stickynotes: (b, p) => {
    b.metal(BPLATE, 0xc4ced8, 0, 0.40, 0, 0.48, 0.52, 0.042);
    b.matte(BPLATE, 0xfff368, -0.11, 0.46, 0.03, 0.16, 0.16, 0.02, 0, 0, 0.08);
    b.matte(BPLATE, 0xfff368, 0.10, 0.30, 0.03, 0.16, 0.16, 0.02, 0, 0, -0.06);
    b.accent(BPLATE, p[0] || 0x3f8cff, 0.10, 0.48, 0.032, 0.16, 0.14, 0.02);
    b.accent(BPLATE, 0xff6b6b, -0.10, 0.28, 0.032, 0.15, 0.14, 0.02);
    b.metal(TCYL, STEEL, 0, 0.72, 0, 0.022, 0.24, 0.022);
    b.accent(BTRAP, p[0] || 0x3f8cff, 0.10, 0.78, 0, 0.18, 0.11, 0.02);
  },
  blueprint: (b, p) => {
    b.metal(TCYL, p[0] || 0x8a6cff, 0, 0.42, 0, 0.078, 0.78, 0.078);
    b.metal(TOR_THIN, STEEL, 0, 0.12, 0, 0.088, 0.088, 0.10, Math.PI / 2);
    b.metal(TOR_THIN, STEEL, 0, 0.72, 0, 0.088, 0.088, 0.10, Math.PI / 2);
    b.accent(CONE, 0x9b7eff, 0, 0.86, 0, 0.13, 0.18, 0.13, Math.PI);
    b.accent(TOR_THIN, 0xd4c4ff, 0, 0.90, 0, 0.14, 0.14, 0.09, Math.PI / 2);
  },
  cable: (b, p) => {
    b.matte(TCYL, DARK, 0, 0.10, 0, 0.056, 0.24, 0.056);
    for (let i = 0; i < 3; i++) {
      b.matte(TOR, p[0] || 0x2ee6a6, 0, 0.26 + i * 0.10, 0, 0.10, 0.10, 0.18, Math.PI / 2);
    }
    b.metal(BBOX, STEEL, 0, 0.58, 0, 0.16, 0.20, 0.12);
    b.accent(BPLATE, p[0] || 0x2ee6a6, 0, 0.70, 0, 0.12, 0.05, 0.08);
  },
  camera: (b) => {
    b.metal(BBOX, 0x46505c, 0, 0.30, 0, 0.30, 0.34, 0.24);
    b.metal(HALF_TOR, GUNMETAL, 0, 0.30, 0.12, 0.13, 0.10, 0.08, Math.PI / 2);
    b.matte(BTRAP_WIDE, 0x1b1b23, 0, 0.58, 0, 0.34, 0.24, 0.26);
    b.accent(CYL, 0x66ccff, 0, 0.66, 0, 0.11, 0.03, 0.11);
    b.accent(SPH, 0xff3b3b, 0.14, 0.44, 0.12, 0.038);
  },
  planner: (b, p) => {
    b.matte(BBOX, p[0] || 0xb39ddb, 0, 0.38, 0, 0.40, 0.52, 0.10);
    b.matte(BBOX, 0xf8f3eb, 0.02, 0.38, 0, 0.36, 0.47, 0.072);
    for (let i = -1; i <= 1; i++) {
      b.metal(TOR_THIN, 0xcfd8dc, -0.20, 0.38 + i * 0.14, 0, 0.055, 0.055, 0.08);
    }
    b.accent(BPLATE, 0xd1c4e9, 0.21, 0.50, 0, 0.06, 0.09, 0.024);
    b.accent(BPLATE, 0xffd27d, 0.21, 0.36, 0, 0.06, 0.09, 0.024);
    b.metal(BBOX, BRASS, 0.18, 0.22, 0.052, 0.07, 0.05, 0.024);
  },
};

// ============================================================================
// OUTFITS — chest-bone local, +Z front
// All 16 core outfits + 2 Batch 4-6 outfits (suit, tracksuit)
// ============================================================================
const OUTFIT = {
  hoodie: (b, p) => {
    b.matte(DOME, p[0], 0, 0.25, -0.18, 0.30, 0.22, 0.24, -0.92, 0, 0);
    b.metal(BPLATE, STEEL, 0, 0.0, 0.26, 0.045, 0.36, 0.026);
    b.matte(TCYL, p[1], -0.06, 0.10, 0.27, 0.016, 0.18, 0.016, 0, 0, 0.08);
    b.matte(TCYL, p[1], 0.06, 0.10, 0.27, 0.016, 0.18, 0.016, 0, 0, -0.08);
    b.matte(BTRAP, shadeHex(p[0], 0.8), 0, -0.14, 0.265, 0.30, 0.14, 0.036);
  },
  armor: (b, p) => {
    b.metal(BTRAP, p[0], -0.40, 0.22, 0, 0.26, 0.18, 0.28, 0, 0, 0.28);
    b.metal(BTRAP, p[0], 0.40, 0.22, 0, 0.26, 0.18, 0.28, 0, 0, -0.28);
    b.metal(BTRAP_WIDE, 0x546474, 0, 0.02, 0.26, 0.36, 0.34, 0.06);
    b.accent(BPLATE, p[1], 0, 0.08, 0.295, 0.22, 0.055, 0.02);
    b.metal(TCYL, STEEL, -0.14, 0.06, -0.26, 0.085, 0.34, 0.085);
    b.metal(TCYL, STEEL, 0.14, 0.06, -0.26, 0.085, 0.34, 0.085);
    b.accent(SPH, p[1], -0.14, 0.24, -0.26, 0.032);
    b.accent(SPH, p[1], 0.14, 0.24, -0.26, 0.032);
  },
  vest: (b, p) => {
    b.matte(BTRAP, p[0], 0, 0.0, 0.25, 0.50, 0.50, 0.055);
    b.matte(BTRAP, p[0], 0, 0.0, -0.25, 0.48, 0.48, 0.055);
    b.metal(BPLATE, 0xe4ecf2, 0, 0.03, 0.282, 0.48, 0.058, 0.018);
    b.metal(BPLATE, 0xe4ecf2, 0, -0.11, 0.282, 0.48, 0.058, 0.018);
    b.matte(BBOX, DARK, 0.15, 0.14, 0.29, 0.09, 0.11, 0.045);
    b.accent(SPH, 0x39c2ff, 0.17, 0.18, 0.315, 0.024);
  },
  shirt: (b, p) => {
    b.matte(BTRAP, WHITE, -0.11, 0.25, 0.24, 0.14, 0.10, 0.032, 0, 0, 0.46);
    b.matte(BTRAP, WHITE, 0.11, 0.25, 0.24, 0.14, 0.10, 0.032, 0, 0, -0.46);
    b.matte(BTRAP_WIDE, p[1], 0, 0.05, 0.265, 0.085, 0.34, 0.028);
    b.metal(BPLATE, STEEL, 0, 0.06, 0.282, 0.09, 0.024, 0.014);
    b.accent(BPLATE, p[0], 0.16, 0.08, 0.27, 0.10, 0.11, 0.024);
  },
  labcoat: (b) => {
    b.matte(BTRAP, WHITE, -0.17, -0.16, 0.24, 0.26, 0.76, 0.048);
    b.matte(BTRAP, WHITE, 0.17, -0.16, 0.24, 0.26, 0.76, 0.048);
    b.matte(BTRAP, WHITE, 0, -0.24, -0.22, 0.60, 0.86, 0.05);
    b.matte(BTRAP, 0xe6eef2, -0.13, 0.19, 0.26, 0.10, 0.24, 0.032, 0, 0, 0.26);
    b.matte(BTRAP, 0xe6eef2, 0.13, 0.19, 0.26, 0.10, 0.24, 0.032, 0, 0, -0.26);
    b.metal(BBOX, STEEL, 0.17, 0.04, 0.275, 0.11, 0.05, 0.028);
    b.accent(BPLATE, 0x39c2ff, 0.17, -0.02, 0.275, 0.11, 0.11, 0.022);
  },
  sweater: (b, p) => {
    b.matte(COLLAR_NECK, p[0], 0, 0.28, 0, 0.28, 0.12, 0.28);
    b.matte(BPLATE, p[1], 0, 0.02, 0.26, 0.48, 0.09, 0.036);
    b.metal(TOR_THIN, STEEL, 0.15, 0.15, 0.275, 0.048, 0.048, 0.04);
    b.accent(SPH, 0x00d4aa, 0.15, 0.15, 0.28, 0.032);
  },
  uniform: (b, p) => {
    b.matte(BTRAP_WIDE, p[1], 0, 0.06, 0.255, 0.095, 0.34, 0.03);
    b.metal(BTRAP_WIDE, BRASS, 0.19, 0.14, 0.28, 0.11, 0.11, 0.032);
    b.matte(BPLATE, CHARCOAL, 0, -0.13, 0.26, 0.50, 0.075, 0.038);
    b.metal(BBOX, STEEL, 0, -0.13, 0.285, 0.10, 0.082, 0.024);
    b.matte(BPLATE, BRASS, -0.26, 0.26, 0.02, 0.16, 0.035, 0.09, 0, 0, 0.18);
    b.matte(BPLATE, BRASS, 0.26, 0.26, 0.02, 0.16, 0.035, 0.09, 0, 0, -0.18);
  },
  apron: (b, p) => {
    b.matte(BTRAP, p[1], 0, -0.10, 0.26, 0.48, 0.70, 0.042);
    b.matte(HALF_TOR, p[1], 0, 0.24, 0.12, 0.16, 0.14, 0.12, 0.45, 0, 0);
    b.matte(BBOX, p[0], 0, -0.02, 0.29, 0.28, 0.20, 0.028);
    b.metal(TCYL, STEEL, 0.10, 0.08, 0.30, 0.028, 0.12, 0.028, 0, 0, -0.2);
  },
  jacket: (b, p) => {
    b.matte(COLLAR_NECK, p[0], 0, 0.27, 0, 0.28, 0.11, 0.28);
    b.metal(BPLATE, STEEL, 0, 0.0, 0.265, 0.04, 0.40, 0.024);
    b.matte(BPLATE, p[1], 0, 0.02, 0.265, 0.48, 0.055, 0.03);
    b.matte(BPLATE, p[1], 0, -0.16, 0.265, 0.48, 0.055, 0.03);
    // Thermal insulated courier delivery pack on back
    b.matte(BBOX, p[0], 0, 0.06, -0.34, 0.48, 0.50, 0.30);
    b.metal(BPLATE, STEEL, 0, 0.26, -0.34, 0.50, 0.045, 0.315);
    b.accent(BPLATE, 0xffd23f, 0, -0.10, -0.495, 0.38, 0.055, 0.02);
  },
  barista: (b, p) => {
    b.matte(BTRAP, LEATHER, 0, -0.10, 0.26, 0.48, 0.70, 0.042);
    b.matte(BBOX, p[1], 0, 0.08, 0.29, 0.30, 0.13, 0.026);
    b.metal(SPH, BRASS, -0.16, 0.22, 0.275, 0.032);
    b.metal(SPH, BRASS, 0.16, 0.22, 0.275, 0.032);
    b.matte(BTRAP, 0xc0392b, -0.07, 0.29, 0.22, 0.11, 0.075, 0.036, 0, 0, -0.15);
    b.matte(BTRAP, 0xc0392b, 0.07, 0.29, 0.22, 0.11, 0.075, 0.036, 0, 0, 0.15);
    b.matte(SPH, 0x99261b, 0, 0.29, 0.23, 0.036);
  },
  tshirt: (b, p) => {
    b.matte(TOR_THIN, p[0], 0, 0.28, 0.01, 0.27, 0.27, 0.22, Math.PI / 2);
    b.accent(BTRAP, p[1], 0, 0.04, 0.265, 0.30, 0.24, 0.028);
    b.metal(HALF_TOR, STEEL, 0, 0.16, 0.25, 0.15, 0.18, 0.06, 0, 0, Math.PI);
  },
  polo: (b, p) => {
    b.matte(BTRAP, WHITE, -0.11, 0.27, 0.23, 0.14, 0.10, 0.032, 0, 0, 0.48);
    b.matte(BTRAP, WHITE, 0.11, 0.27, 0.23, 0.14, 0.10, 0.032, 0, 0, -0.48);
    b.matte(BPLATE, WHITE, 0, 0.15, 0.26, 0.075, 0.18, 0.024);
    b.matte(BPLATE, p[1], 0, -0.02, 0.26, 0.50, 0.062, 0.03);
    b.metal(SPH, STEEL, 0, 0.18, 0.278, 0.022);
  },
  flannel: (b, p) => {
    for (let i = -1; i <= 1; i++) {
      b.matte(BPLATE, p[1], i * 0.16, 0.0, 0.26, 0.055, 0.54, 0.03);
    }
    b.matte(BPLATE, p[0], 0, 0.08, 0.265, 0.48, 0.05, 0.026);
    b.matte(BPLATE, p[1], 0, -0.10, 0.265, 0.48, 0.05, 0.026);
    b.metal(SPH, STEEL, -0.14, 0.22, 0.28, 0.024);
    b.metal(SPH, STEEL, 0.14, 0.22, 0.28, 0.024);
  },
  blazer: (b, p) => {
    b.matte(BTRAP, p[1], -0.14, 0.11, 0.26, 0.12, 0.38, 0.034, 0, 0, 0.26);
    b.matte(BTRAP, p[1], 0.14, 0.11, 0.26, 0.12, 0.38, 0.034, 0, 0, -0.26);
    b.matte(BTRAP_WIDE, 0xc0392b, 0, 0.08, 0.285, 0.068, 0.28, 0.024);
    b.metal(SPH, BRASS, -0.15, 0.16, 0.285, 0.032);
    b.matte(BTRAP, WHITE, 0.18, 0.06, 0.28, 0.085, 0.055, 0.02);
  },
  cardigan: (b, p) => {
    b.matte(BTRAP, p[1], -0.19, -0.02, 0.26, 0.12, 0.56, 0.036);
    b.matte(BTRAP, p[1], 0.19, -0.02, 0.26, 0.12, 0.56, 0.036);
    b.matte(HALF_TOR, p[0], 0, 0.26, 0.10, 0.24, 0.22, 0.16, 0.55, 0, 0);
    b.metal(SPH, BRASS, 0, 0.08, 0.275, 0.032);
    b.metal(SPH, BRASS, 0, -0.08, 0.275, 0.032);
    b.accent(SPH, 0xff5252, -0.19, 0.16, 0.285, 0.034);
  },
  turtleneck: (b, p) => {
    b.matte(COLLAR_NECK, p[0], 0, 0.29, 0, 0.29, 0.16, 0.29);
    b.metal(BPLATE, 0x1e2636, 0, 0.02, 0.26, 0.23, 0.23, 0.032);
    const tiles = [
      [-0.055, 0.075, p[0]],
      [0.055, 0.075, p[1]],
      [-0.055, -0.035, p[1]],
      [0.055, -0.035, p[0]],
    ];
    for (const [x, y, col] of tiles) {
      b.accent(BPLATE, col, x, y, 0.285, 0.085, 0.085, 0.022);
    }
  },
  // Batch 4-6 extended outfits
  suit: (b, p) => {
    b.matte(BTRAP, p[0], -0.15, 0.12, 0.26, 0.14, 0.42, 0.038, 0, 0, 0.24);
    b.matte(BTRAP, p[0], 0.15, 0.12, 0.26, 0.14, 0.42, 0.038, 0, 0, -0.24);
    b.matte(BTRAP_WIDE, 0x9b2226, 0, 0.06, 0.285, 0.075, 0.30, 0.024);
    b.metal(BPLATE, BRASS, 0, 0.08, 0.30, 0.08, 0.02, 0.012);
    b.matte(BTRAP, WHITE, 0.19, 0.08, 0.285, 0.085, 0.05, 0.02);
  },
  tracksuit: (b, p) => {
    b.matte(COLLAR_NECK, p[0], 0, 0.28, 0, 0.28, 0.13, 0.28);
    b.matte(BPLATE, 0x1b1b23, -0.18, 0.0, 0.26, 0.07, 0.50, 0.03);
    b.matte(BPLATE, 0x1b1b23, 0.18, 0.0, 0.26, 0.07, 0.50, 0.03);
    b.metal(BPLATE, STEEL, 0, 0.0, 0.268, 0.036, 0.46, 0.022);
    b.accent(SPH, 0xff3b3b, -0.10, 0.14, 0.28, 0.036);
  },
};

const PIXEL_FALLBACK = (b, p) => {
  b.accent(OCT, p[1], 0, 0.04, 0.26, 1.0, 1.0, 0.55);
};

// ============================================================================
// VEHICLE — Electric Kick-Scooter (Courier)
// ============================================================================
function buildScooter(b, p) {
  // Aerodynamic tapered deck + anti-slip grip mat + LED side rail accents
  b.matte(BTRAP, p[0], 0, 0.0, 0, 0.34, 0.065, 0.94, Math.PI / 2);
  b.matte(BPLATE, CHARCOAL, 0, 0.036, -0.02, 0.25, 0.018, 0.78);
  b.accent(BPLATE, 0xffd23f, -0.165, 0.0, 0, 0.022, 0.032, 0.72);
  b.accent(BPLATE, 0xffd23f, 0.165, 0.0, 0, 0.022, 0.032, 0.72);
  // Front & rear rubber tires + brushed aluminum wheel hubs + fenders
  for (const wz of [0.50, -0.50]) {
    b.matte(TOR, CHARCOAL, 0, -0.01, wz, 0.13, 0.13, 0.24, 0, Math.PI / 2);
    b.metal(CYL, STEEL, 0, -0.01, wz, 0.08, 0.08, 0.08, 0, 0, Math.PI / 2);
    b.matte(HALF_TOR, p[0], 0, 0.02, wz, 0.16, 0.16, 0.26, 0, Math.PI / 2);
  }
  // Brushed aluminum steering column + front fork struts + handlebars + rubber grips
  b.metal(TCYL, 0xc4ced8, 0, 0.36, 0.45, 0.03, 0.68, 0.03, -0.18, 0, 0);
  b.metal(TCYL, STEEL, -0.06, 0.10, 0.49, 0.018, 0.24, 0.018, -0.14, 0, 0);
  b.metal(TCYL, STEEL, 0.06, 0.10, 0.49, 0.018, 0.24, 0.018, -0.14, 0, 0);
  b.metal(TCYL, STEEL, 0, 0.69, 0.39, 0.024, 0.54, 0.024, 0, 0, Math.PI / 2);
  b.matte(CAP, CHARCOAL, -0.24, 0.69, 0.39, 0.044, 0.08, 0.044, 0, 0, Math.PI / 2);
  b.matte(CAP, CHARCOAL, 0.24, 0.69, 0.39, 0.044, 0.08, 0.044, 0, 0, Math.PI / 2);
  // Headlight + tail brake bar
  b.metal(LAMP_HEAD, GUNMETAL, 0, 0.63, 0.45, 0.055, 0.08, 0.055, Math.PI / 2);
  b.accent(SPH, 0xfff3a0, 0, 0.63, 0.49, 0.042);
  b.accent(BPLATE, 0xff4444, 0, 0.06, -0.56, 0.12, 0.032, 0.024);
}

// ============================================================================
// CUSTOM GEAR OVERRIDE REGISTRY (Wave 2 Champion-Specific Sculpted Gear)
// ============================================================================
const VALID_SLOTS = new Set(['hat', 'prop', 'offhand', 'outfit', 'back', 'vehicle']);

/**
 * Register bespoke champion-specific sculpted gear builders for any subset of slots:
 * `{ hat?, prop?, offhand?, outfit?, back?, vehicle? }`.
 * Each builder receives `(b, pal, look)` where `b` provides `matte()`, `metal()`, `accent()`, `part()`, and `b.geo`.
 * A builder may optionally return a pre-built `THREE.BufferGeometry` directly.
 */
export function registerCustomGear(champId, builders) {
  if (!champId || !builders) return;
  const entry = customRegistry.get(champId) || {};
  for (const [slot, fn] of Object.entries(builders)) {
    if (!VALID_SLOTS.has(slot) || typeof fn !== 'function') continue;
    entry[slot] = fn;
    const key = champId + ':' + slot;
    if (cacheFlat.has(key)) {
      const old = cacheFlat.get(key);
      if (old) old.dispose();
      cacheFlat.delete(key);
    }
    if (cachePBR.has(key)) {
      const old = cachePBR.get(key);
      if (old) old.dispose();
      cachePBR.delete(key);
    }
  }
  customRegistry.set(champId, entry);
}

export function hasCustomGear(champId, slot) {
  const entry = customRegistry.get(champId);
  return !!(entry && (slot ? entry[slot] : true));
}

function buildSlot(champId, look, slot, multiGroup) {
  const pal = (look && look.palette) || [0xffffff, 0x888888];
  const custom = customRegistry.get(champId);
  const customFn = custom && custom[slot];
  const b = createCollector();

  if (customFn) {
    const directGeo = customFn(b, pal, look);
    if (directGeo && directGeo.isBufferGeometry) return directGeo;
    return finalizeGeometry(b._buckets, multiGroup, slot, b.noAutoFit);
  }

  if (slot === 'vehicle') {
    buildScooter(b, pal);
  } else if (slot === 'hat') {
    const hatKey = look && look.hat;
    if (!hatKey || hatKey === 'none') return null;
    const fn = HATS[hatKey];
    if (fn) fn(b, pal);
  } else if (slot === 'prop') {
    const propKey = look && look.prop;
    if (!propKey || propKey === 'none') return null;
    const fn = PROPS[propKey];
    if (fn) fn(b, pal);
  } else if (slot === 'outfit') {
    const outfitKey = look && look.outfit;
    if (outfitKey === 'none') return null;
    const fn = (outfitKey && OUTFIT[outfitKey]) || PIXEL_FALLBACK;
    fn(b, pal);
  } else {
    // 'offhand' and 'back' are populated via registerCustomGear() in Wave 2
    return null;
  }

  return finalizeGeometry(b._buckets, multiGroup, slot, b.noAutoFit);
}

/**
 * Cached single merged non-grouped vertex-colored geometry with baked vertical AO
 * for (champId, slot); slot in 'hat' | 'prop' | 'offhand' | 'outfit' | 'back' | 'vehicle'.
 * Paired with gearMaterial(). Returns null when nothing to draw.
 */
export function gearGeometry(champId, look, slot) {
  const key = champId + ':' + slot;
  if (cacheFlat.has(key)) return cacheFlat.get(key);
  const g = buildSlot(champId, look, slot, false);
  cacheFlat.set(key, g);
  return g;
}

/**
 * Cached 3-group [matte, metal, accent] BufferGeometry with baked vertical AO
 * for (champId, slot); paired with gearMaterials(). Returns null when nothing to draw.
 */
export function gearGeometryPBR(champId, look, slot) {
  const key = champId + ':' + slot;
  if (cachePBR.has(key)) return cachePBR.get(key);
  const g = buildSlot(champId, look, slot, true);
  cachePBR.set(key, g);
  return g;
}

/** Dispose all cached gear geometries and shared materials. */
export function disposeGear() {
  for (const g of cacheFlat.values()) g && g.dispose();
  cacheFlat.clear();
  for (const g of cachePBR.values()) g && g.dispose();
  cachePBR.clear();
  if (MAT_SINGLE) {
    MAT_SINGLE.dispose();
    MAT_SINGLE = null;
  }
  if (MATS_PBR) {
    for (const m of MATS_PBR) m && m.dispose();
    MATS_PBR = null;
  }
}
