// units/proc-archetypes.js - Non-boxy 8-archetype procedural character sculpting kit,
// single-draw-call per-vertex PBR (aPbr) geometry merger, and Champion Visual Profile Registry.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _col = new THREE.Color();

const DEFAULT_SKINS = [0xf1c9a5, 0xd9a273, 0xb87a4b, 0xf7dcc3, 0x8d5a3a];
const DARK_TRIM = 0x222630;
const STEEL_DEFAULT = 0xb8c2cc;
const EYE_WHITE = 0xf6f8fb;
const EYE_PUPIL = 0x151821;

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shadeColor(hex, factor) {
  return _col.set(hex).multiplyScalar(factor).getHex();
}

// ---- Sculpting Primitive Kit (Zero raw un-beveled boxes) ----
export const SCULPT = {
  lathe(pts, segs = 7) {
    const v2 = new Array(pts.length);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (Array.isArray(p)) v2[i] = new THREE.Vector2(Math.max(0, p[0]), p[1]);
      else v2[i] = new THREE.Vector2(Math.max(0, p.x), p.y);
    }
    const g = new THREE.LatheGeometry(v2, Math.max(5, Math.min(segs, 8)));
    g.computeVertexNormals();
    return g;
  },

  bevelBox(w, h, d, r = 0.04) {
    const aw = Math.max(0.01, Math.abs(w));
    const ah = Math.max(0.01, Math.abs(h));
    const ad = Math.max(0.01, Math.abs(d));
    const hw = aw * 0.5;
    const hh = ah * 0.5;
    const cr = Math.min(Math.max(0.004, r), Math.min(hw, hh) * 0.42);

    const shape = new THREE.Shape();
    shape.moveTo(-hw + cr, -hh);
    shape.lineTo(hw - cr, -hh);
    shape.lineTo(hw, -hh + cr);
    shape.lineTo(hw, hh - cr);
    shape.lineTo(hw - cr, hh);
    shape.lineTo(-hw + cr, hh);
    shape.lineTo(-hw, hh - cr);
    shape.lineTo(-hw, -hh + cr);
    shape.closePath();

    const g = new THREE.ExtrudeGeometry(shape, {
      depth: ad,
      bevelEnabled: false,
      curveSegments: 1,
    });
    g.center();
    g.computeVertexNormals();
    return g;
  },

  taperCyl(rt, rb, h, segs = 7) {
    const g = new THREE.CylinderGeometry(
      Math.max(0, rt),
      Math.max(0, rb),
      Math.max(0.004, h),
      Math.max(5, Math.min(segs, 8)),
      1,
      false
    );
    g.computeVertexNormals();
    return g;
  },

  capsule(r, len, segs = 6) {
    const g = new THREE.CapsuleGeometry(
      Math.max(0.004, r),
      Math.max(0.004, len),
      1,
      Math.max(5, Math.min(segs, 6))
    );
    g.computeVertexNormals();
    return g;
  },

  dome(r, segs = 7) {
    const s = Math.max(5, Math.min(segs, 8));
    const g = new THREE.SphereGeometry(
      Math.max(0.004, r),
      s,
      3,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.5
    );
    g.computeVertexNormals();
    return g;
  },

  wedge(w, h, d) {
    const aw = Math.max(0.01, Math.abs(w));
    const ah = Math.max(0.01, Math.abs(h));
    const ad = Math.max(0.01, Math.abs(d));
    const hw = aw * 0.5;
    const tw = Math.max(0.003, hw * 0.24);
    const hh = ah * 0.5;

    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hh);
    shape.lineTo(hw, -hh);
    shape.lineTo(tw, hh);
    shape.lineTo(-tw, hh);
    shape.closePath();

    const g = new THREE.ExtrudeGeometry(shape, {
      depth: ad,
      bevelEnabled: false,
      curveSegments: 1,
    });
    g.center();
    g.computeVertexNormals();
    return g;
  },

  torus(R, r, segs = 8) {
    const g = new THREE.TorusGeometry(
      Math.max(0.004, R),
      Math.max(0.002, r),
      4,
      Math.max(6, Math.min(segs, 10))
    );
    g.computeVertexNormals();
    return g;
  },
};

/**
 * Bake a transformed geometry piece into a role bucket (matte / metal / accent)
 * with vertical vertex-AO gradient (default 0.74 -> 1.00) baked into vertex colors.
 */
export function addPart(
  bucket,
  geo,
  colorHex,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = sx,
  sz = sx,
  rx = 0,
  ry = 0,
  rz = 0,
  aoRange = [0.74, 1.0]
) {
  if (!bucket || !geo) return;
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();

  _mat4.compose(
    _pos.set(x, y, z),
    _quat.setFromEuler(_euler.set(rx, ry, rz)),
    _scl.set(sx, sy, sz)
  );
  g.applyMatrix4(_mat4);

  const posAttr = g.attributes.position;
  const count = posAttr.count;
  const colArr = new Float32Array(count * 3);
  _col.set(colorHex);

  let aoLow = 1.0;
  let aoHigh = 1.0;
  if (Array.isArray(aoRange) && aoRange.length >= 2) {
    aoLow = aoRange[0];
    aoHigh = aoRange[1];
  } else if (typeof aoRange === 'number') {
    aoLow = aoRange;
    aoHigh = 1.0;
  }

  let minY = Infinity;
  let maxY = -Infinity;
  if (aoLow !== aoHigh) {
    for (let i = 0; i < count; i++) {
      const py = posAttr.getY(i);
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  }
  const spanY = maxY - minY;
  const useAo = aoLow !== aoHigh && spanY > 1e-4;

  for (let i = 0; i < count; i++) {
    let ao = aoHigh;
    if (useAo) {
      const t = (posAttr.getY(i) - minY) / spanY;
      ao = aoLow + (aoHigh - aoLow) * t;
    }
    colArr[i * 3] = _col.r * ao;
    colArr[i * 3 + 1] = _col.g * ao;
    colArr[i * 3 + 2] = _col.b * ao;
  }

  g.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  bucket.push(g);
}

const PBR_MATTE = Object.freeze([0.78, 0.06, 0.0]);
const PBR_METAL = Object.freeze([0.32, 0.80, 0.0]);
const PBR_ACCENT = Object.freeze([0.42, 0.15, 1.0]);

function tagPbrBucket(list, pbr, out) {
  if (!list || !list.length) return;
  const rx = pbr[0];
  const my = pbr[1];
  const az = pbr[2];
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    const pos = g.attributes && g.attributes.position;
    if (!pos) continue;
    const count = pos.count;
    const arr = new Float32Array(count * 3);
    for (let j = 0; j < count; j++) {
      const j3 = j * 3;
      arr[j3] = rx;
      arr[j3 + 1] = my;
      arr[j3 + 2] = az;
    }
    g.setAttribute('aPbr', new THREE.BufferAttribute(arr, 3));
    out.push(g);
  }
}

function mergeBucketTranslated(dst, src, dy) {
  const roles = ['matte', 'metal', 'accent'];
  for (let r = 0; r < roles.length; r++) {
    const role = roles[r];
    const list = src[role];
    if (!list || !list.length) continue;
    for (let i = 0; i < list.length; i++) {
      list[i].translate(0, dy, 0);
      dst[role].push(list[i]);
    }
    list.length = 0;
  }
}

/**
 * Merge 3 PBR role buckets (matte / metal / accent) into a single non-grouped
 * BufferGeometry with a per-vertex `aPbr` vec3 attribute (roughness, metalness, accentMask).
 * Pads boundingSphere.radius by +1.2 so frustum culling never pops during cast/swing animations.
 * Disposes all intermediate geometries.
 */
export function mergeRoleBuckets(matte, metal, accent, _lite = false) {
  const all = [];
  tagPbrBucket(matte, PBR_MATTE, all);
  tagPbrBucket(metal, PBR_METAL, all);
  tagPbrBucket(accent, PBR_ACCENT, all);
  if (!all.length) return null;

  const merged = all.length === 1 ? all[0] : mergeGeometries(all, false);
  if (all.length > 1) {
    for (let i = 0; i < all.length; i++) all[i].dispose();
  }
  if (!merged) return null;

  merged.clearGroups();
  merged.computeBoundingSphere();
  if (merged.boundingSphere) {
    merged.boundingSphere.radius += 1.2;
  }
  return merged;
}

export function createBuckets() {
  return { matte: [], metal: [], accent: [] };
}

// ---- 8 Locked Non-Boxy Archetype Metrics ----
export const ARCHETYPE_METRICS = Object.freeze({
  A1_BULWARK: Object.freeze({
    id: 'A1_BULWARK',
    H: 2.18,
    shW: 1.38,
    shX: 0.69,
    waistW: 0.86,
    hipY: 0.74,
    hipX: 0.28,
    shY: 1.68,
    neckY: 1.88,
    headY: 0.22,
    elbowY: 0.34,
    forearmLen: 0.34,
    kneeY: 0.37,
    shinLen: 0.37,
    lean: -0.04,
    locomotionMode: 'biped',
    hasCoat: false,
    hasPack: false,
    hasOrbit: false,
    hasChassis: false,
    hasVehicle: false,
  }),
  A2_STRIKER: Object.freeze({
    id: 'A2_STRIKER',
    H: 2.02,
    shW: 1.06,
    shX: 0.53,
    waistW: 0.62,
    hipY: 0.84,
    hipX: 0.21,
    shY: 1.60,
    neckY: 1.78,
    headY: 0.21,
    elbowY: 0.32,
    forearmLen: 0.31,
    kneeY: 0.42,
    shinLen: 0.42,
    lean: 0.10,
    locomotionMode: 'biped',
    hasCoat: false,
    hasPack: false,
    hasOrbit: false,
    hasChassis: false,
    hasVehicle: false,
  }),
  A3_PHANTOM: Object.freeze({
    id: 'A3_PHANTOM',
    H: 1.94,
    shW: 0.84,
    shX: 0.42,
    waistW: 0.50,
    hipY: 0.88,
    hipX: 0.18,
    shY: 1.52,
    neckY: 1.70,
    headY: 0.20,
    elbowY: 0.30,
    forearmLen: 0.30,
    kneeY: 0.44,
    shinLen: 0.44,
    lean: 0.16,
    locomotionMode: 'biped',
    hasCoat: true,
    coatStyle: 'tail',
    hasPack: false,
    hasOrbit: false,
    hasChassis: false,
    hasVehicle: false,
  }),
  A4_COAT_MAGE: Object.freeze({
    id: 'A4_COAT_MAGE',
    H: 2.14,
    shW: 0.88,
    shX: 0.44,
    waistW: 0.56,
    hipY: 0.96,
    hipX: 0.19,
    shY: 1.68,
    neckY: 1.88,
    headY: 0.21,
    elbowY: 0.33,
    forearmLen: 0.32,
    kneeY: 0.48,
    shinLen: 0.48,
    lean: 0.0,
    locomotionMode: 'biped',
    hasCoat: true,
    coatStyle: 'split',
    hasPack: false,
    hasOrbit: true,
    hasChassis: false,
    hasVehicle: false,
  }),
  A5_MARKSMAN: Object.freeze({
    id: 'A5_MARKSMAN',
    H: 1.98,
    shW: 0.92,
    shX: 0.46,
    waistW: 0.58,
    hipY: 0.86,
    hipX: 0.20,
    shY: 1.56,
    neckY: 1.74,
    headY: 0.20,
    elbowY: 0.31,
    forearmLen: 0.30,
    kneeY: 0.43,
    shinLen: 0.43,
    lean: 0.04,
    locomotionMode: 'biped',
    hasCoat: false,
    hasPack: false,
    hasOrbit: false,
    hasChassis: false,
    hasVehicle: false,
  }),
  A6_PACK_SUPPORT: Object.freeze({
    id: 'A6_PACK_SUPPORT',
    H: 1.92,
    shW: 0.94,
    shX: 0.47,
    waistW: 0.66,
    hipY: 0.78,
    hipX: 0.21,
    shY: 1.48,
    neckY: 1.66,
    headY: 0.21,
    elbowY: 0.29,
    forearmLen: 0.28,
    kneeY: 0.39,
    shinLen: 0.39,
    lean: 0.05,
    locomotionMode: 'biped',
    hasCoat: false,
    hasPack: true,
    hasOrbit: false,
    hasChassis: false,
    hasVehicle: false,
  }),
  A7_CHASSIS_MECH: Object.freeze({
    id: 'A7_CHASSIS_MECH',
    H: 1.88,
    shW: 1.10,
    shX: 0.55,
    waistW: 0.74,
    hipY: 0.66,
    hipX: 0.22,
    shY: 1.42,
    neckY: 1.62,
    headY: 0.20,
    elbowY: 0.30,
    forearmLen: 0.29,
    kneeY: 0.33,
    shinLen: 0.33,
    lean: 0.0,
    locomotionMode: 'hover',
    hasCoat: false,
    hasPack: true,
    hasOrbit: false,
    hasChassis: true,
    hasVehicle: false,
  }),
  A8_MOBILITY_RIDER: Object.freeze({
    id: 'A8_MOBILITY_RIDER',
    H: 2.04,
    shW: 0.96,
    shX: 0.48,
    waistW: 0.62,
    hipY: 0.84,
    hipX: 0.20,
    shY: 1.56,
    neckY: 1.74,
    headY: 0.21,
    elbowY: 0.31,
    forearmLen: 0.30,
    kneeY: 0.42,
    shinLen: 0.42,
    lean: 0.08,
    locomotionMode: 'biped',
    hasCoat: false,
    hasPack: true,
    hasOrbit: false,
    hasChassis: false,
    hasVehicle: true,
  }),
});

export const LEGACY_KIND_MAP = Object.freeze({
  robot: 'A7_CHASSIS_MECH',
  round: 'A6_PACK_SUPPORT',
  tall: 'A4_COAT_MAGE',
  block: 'A1_BULWARK',
});

export function resolveArchetype(kindOrArch) {
  if (kindOrArch && ARCHETYPE_METRICS[kindOrArch]) return kindOrArch;
  if (kindOrArch && LEGACY_KIND_MAP[kindOrArch]) return LEGACY_KIND_MAP[kindOrArch];
  return 'A2_STRIKER';
}

// ---- Champion Visual Profile Registry ----
const _profiles = new Map();
const _geoCache = new Map();

function disposeEntry(entry) {
  if (!entry) return;
  for (const k in entry.limbs) {
    if (entry.limbs[k]) entry.limbs[k].dispose();
  }
  for (const k in entry.secondary) {
    if (entry.secondary[k]) entry.secondary[k].dispose();
  }
  for (const sk in entry.stances) {
    const st = entry.stances[sk];
    if (!st) continue;
    if (st.weaponR) st.weaponR.dispose();
    if (st.weaponL) st.weaponL.dispose();
    if (st.backProp) st.backProp.dispose();
    if (st.secondary) {
      for (const k in st.secondary) {
        if (st.secondary[k]) st.secondary[k].dispose();
      }
    }
  }
}

export function registerChampionProfile(id, profile) {
  if (!id || !profile) return;
  _profiles.set(id, profile);
  const prefix = id + ':';
  for (const [key, entry] of _geoCache.entries()) {
    if (key.startsWith(prefix)) {
      disposeEntry(entry);
      _geoCache.delete(key);
    }
  }
}

export function getChampionProfile(id) {
  return _profiles.get(id) || null;
}

export function disposeArchetypeCache() {
  for (const entry of _geoCache.values()) disposeEntry(entry);
  _geoCache.clear();
}

function resolvePalette(champId, legacyPal, profile) {
  const pp = (profile && profile.palette) || null;
  const fallbackA = (Array.isArray(legacyPal) && legacyPal[0] !== undefined) ? legacyPal[0] : 0x4a6fa5;
  const fallbackB = (Array.isArray(legacyPal) && legacyPal[1] !== undefined) ? legacyPal[1] : 0x39c2ff;
  const skinIdx = hashStr(champId || 'dev') % DEFAULT_SKINS.length;
  return {
    matte: (pp && pp.matte !== undefined) ? pp.matte : fallbackA,
    metal: (pp && pp.metal !== undefined) ? pp.metal : STEEL_DEFAULT,
    accent: (pp && pp.accent !== undefined) ? pp.accent : fallbackB,
    skin: (pp && pp.skin !== undefined) ? pp.skin : DEFAULT_SKINS[skinIdx],
    hair: (pp && pp.hair !== undefined) ? pp.hair : DARK_TRIM,
    trim: (pp && pp.trim !== undefined) ? pp.trim : shadeColor((pp && pp.matte !== undefined) ? pp.matte : fallbackA, 0.72),
    emissiveIdle: Math.min(0.85, (pp && pp.emissiveIdle !== undefined) ? pp.emissiveIdle : 0.72),
    emissiveCast: (pp && pp.emissiveCast !== undefined) ? pp.emissiveCast : 1.85,
  };
}

// ---- Default Sculpted Archetype Builders ----
function buildHumanoidHead(buckets, ctx, widthMul = 1.0, heightMul = 1.0) {
  const { K, pal, lite } = ctx;
  const segs = lite ? 5 : 7;
  const hy = K.headY;
  const rx = 0.21 * widthMul;
  const ry = 0.22 * heightMul;

  // Sculpted ovoid head via lathe (chin -> jaw -> temple -> crown)
  const headGeo = SCULPT.lathe([
    [0.001, -ry * 0.95],
    [rx * 0.72, -ry * 0.65],
    [rx * 1.02, ry * 0.10],
    [rx * 0.78, ry * 0.78],
    [0.001, ry * 1.02],
  ], segs);
  addPart(buckets.matte, headGeo, pal.skin, 0, hy, 0, 1, 1, 0.96, 0, 0, 0, [0.80, 1.0]);
  headGeo.dispose();

  // Neck connector
  const neckGeo = SCULPT.taperCyl(0.085 * widthMul, 0.105 * widthMul, 0.14, 5);
  addPart(buckets.matte, neckGeo, shadeColor(pal.skin, 0.88), 0, 0.03, 0, 1, 1, 1, 0, 0, 0, [0.72, 0.95]);
  neckGeo.dispose();

  // Stylized eyes + pupils (lean wedges/domes, skipped on lite)
  if (!lite) {
    const eyeZ = rx * 0.88;
    const eyeX = rx * 0.38;
    const eyeGeo = SCULPT.wedge(0.044, 0.048, 0.022);
    const pupGeo = SCULPT.wedge(0.024, 0.028, 0.018);
    addPart(buckets.matte, eyeGeo, EYE_WHITE, -eyeX, hy + 0.02, eyeZ, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    addPart(buckets.matte, eyeGeo, EYE_WHITE, eyeX, hy + 0.02, eyeZ, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    addPart(buckets.matte, pupGeo, EYE_PUPIL, -eyeX, hy + 0.015, eyeZ + 0.010, 1, 1, 1, 0, 0, 0, [0.9, 1.0]);
    addPart(buckets.matte, pupGeo, EYE_PUPIL, eyeX, hy + 0.015, eyeZ + 0.010, 1, 1, 1, 0, 0, 0, [0.9, 1.0]);
    eyeGeo.dispose();
    pupGeo.dispose();
  }

  // Hair cap dome (non-boxy crown)
  const hairGeo = SCULPT.dome(rx * 1.06, segs);
  addPart(buckets.matte, hairGeo, pal.hair, 0, hy + ry * 0.22, -0.02, 1.0, heightMul * 0.92, 1.02, -0.14, 0, 0, [0.76, 1.0]);
  hairGeo.dispose();
}

function buildMechHead(buckets, ctx) {
  const { K, pal, lite } = ctx;
  const segs = lite ? 8 : 12;
  const hy = K.headY;

  // Metallic neck collar ring
  const colGeo = SCULPT.taperCyl(0.16, 0.20, 0.10, segs);
  addPart(buckets.metal, colGeo, pal.metal, 0, 0.04, 0, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);
  colGeo.dispose();

  // Domed glass/acrylic sensor head
  const domeGeo = SCULPT.dome(0.27, segs);
  addPart(buckets.matte, domeGeo, pal.matte, 0, hy - 0.05, 0, 1.04, 1.10, 1.04, 0, 0, 0, [0.78, 1.0]);
  domeGeo.dispose();

  // Lower sensor chin bezel
  const chinGeo = SCULPT.taperCyl(0.27, 0.21, 0.12, segs);
  addPart(buckets.metal, chinGeo, pal.metal, 0, hy - 0.10, 0, 1, 1, 1, 0, 0, 0, [0.72, 0.96]);
  chinGeo.dispose();

  // Recessed dark visor band + glowing optic bar
  const visorFrame = SCULPT.bevelBox(0.36, 0.11, 0.12, 0.025);
  addPart(buckets.matte, visorFrame, 0x0d151e, 0, hy + 0.03, 0.21, 1, 1, 1, 0, 0, 0, [0.85, 1.0]);
  visorFrame.dispose();

  const opticBar = SCULPT.bevelBox(0.28, 0.048, 0.05, 0.012);
  addPart(buckets.accent, opticBar, pal.accent, 0, hy + 0.03, 0.26, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
  opticBar.dispose();

  // Twin sensor antennas
  if (!lite) {
    const ant = SCULPT.taperCyl(0.012, 0.022, 0.24, 6);
    const tip = SCULPT.dome(0.032, 6);
    addPart(buckets.metal, ant, pal.metal, 0.18, hy + 0.26, -0.02, 1, 1, 1, 0, 0, -0.18);
    addPart(buckets.accent, tip, pal.accent, 0.20, hy + 0.38, -0.02, 1, 1.2, 1, 0, 0, 0, [0.95, 1.0]);
    addPart(buckets.metal, ant, pal.metal, -0.18, hy + 0.22, -0.02, 1, 0.8, 1, 0, 0, 0.18);
    ant.dispose();
    tip.dispose();
  }
}

function buildDefaultTorso(buckets, ctx) {
  const { K, pal, lite } = ctx;
  const segs = lite ? 7 : 10;
  const arch = K.id;
  const hTorso = K.neckY - K.hipY;
  const midY = K.hipY + hTorso * 0.52;

  if (arch === 'A1_BULWARK') {
    // Broad chamfered trapezoid chest + tapered waist + sculpted shoulder pauldrons
    const waist = SCULPT.taperCyl(K.shW * 0.34, K.waistW * 0.44, hTorso * 0.48, segs);
    addPart(buckets.matte, waist, pal.trim, 0, K.hipY + hTorso * 0.24, 0, 1.15, 1, 0.82, 0, 0, 0, [0.72, 0.96]);
    waist.dispose();

    const chest = SCULPT.bevelBox(K.shW * 0.72, hTorso * 0.56, 0.52, 0.09);
    addPart(buckets.matte, chest, pal.matte, 0, K.shY - 0.14, 0.02, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);
    chest.dispose();

    // Heavy utility belt + metal buckle
    const belt = SCULPT.bevelBox(K.waistW * 0.94, 0.13, 0.48, 0.03);
    addPart(buckets.matte, belt, DARK_TRIM, 0, K.hipY + 0.10, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.96]);
    belt.dispose();

    const buckle = SCULPT.bevelBox(0.18, 0.12, 0.08, 0.02);
    addPart(buckets.metal, buckle, pal.metal, 0, K.hipY + 0.10, 0.25, 1, 1, 1, 0, 0, 0, [0.85, 1.0]);
    buckle.dispose();

    // Dual chamfered shoulder pauldrons
    const pauldron = SCULPT.dome(0.26, segs);
    addPart(buckets.metal, pauldron, pal.metal, K.shX * 0.82, K.shY + 0.05, 0, 1.08, 0.75, 1.02, 0, 0, -0.26, [0.78, 1.0]);
    addPart(buckets.metal, pauldron, pal.metal, -K.shX * 0.82, K.shY + 0.05, 0, 1.08, 0.75, 1.02, 0, 0, 0.26, [0.78, 1.0]);
    pauldron.dispose();

    // Chest badge / accent bar
    const badge = SCULPT.bevelBox(0.28, 0.08, 0.06, 0.015);
    addPart(buckets.accent, badge, pal.accent, 0, K.shY - 0.10, 0.28, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    badge.dispose();
  } else if (arch === 'A7_CHASSIS_MECH') {
    // Non-humanoid tiered server-chassis torso + recessed LED bay
    const core = SCULPT.bevelBox(0.76, 0.68, 0.52, 0.08);
    addPart(buckets.matte, core, pal.matte, 0, K.hipY + 0.56, 0, 1, 1, 1, 0, 0, 0, [0.74, 1.0]);
    core.dispose();

    const lowerWaist = SCULPT.taperCyl(0.32, 0.24, 0.28, segs);
    addPart(buckets.metal, lowerWaist, pal.metal, 0, K.hipY + 0.14, 0, 1, 1, 1, 0, 0, 0, [0.72, 0.94]);
    lowerWaist.dispose();

    // Front recessed server LED diagnostic bay
    const bay = SCULPT.bevelBox(0.46, 0.34, 0.08, 0.02);
    addPart(buckets.metal, bay, DARK_TRIM, 0, K.hipY + 0.56, 0.25, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
    bay.dispose();

    const led = SCULPT.bevelBox(0.34, 0.08, 0.04, 0.01);
    addPart(buckets.accent, led, pal.accent, 0, K.hipY + 0.64, 0.29, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    if (!lite) {
      addPart(buckets.accent, led, pal.accent, 0, K.hipY + 0.50, 0.29, 0.72, 0.75, 1, 0, 0, 0, [0.95, 1.0]);
    }
    led.dispose();

    // Side cooling fin rails
    const fin = SCULPT.wedge(0.14, 0.44, 0.26);
    addPart(buckets.metal, fin, pal.metal, 0.42, K.hipY + 0.56, -0.02, 1, 1, 1, 0, 0, -0.15);
    addPart(buckets.metal, fin, pal.metal, -0.42, K.hipY + 0.56, -0.02, 1, 1, 1, 0, 0, 0.15);
    fin.dispose();
  } else {
    // Sculpted V-taper Lathe torso for A2, A3, A4, A5, A6, A8
    const rw = K.waistW * 0.46;
    const rc = K.shW * 0.39;
    const depthRatio = arch === 'A6_PACK_SUPPORT' ? 0.78 : arch === 'A3_PHANTOM' ? 0.64 : 0.70;
    const torsoLathe = SCULPT.lathe([
      [rw * 0.88, 0],
      [rw * 1.04, hTorso * 0.14],
      [rw * 0.94, hTorso * 0.34],
      [rc * 0.96, hTorso * 0.70],
      [rc * 1.02, hTorso * 0.88],
      [rc * 0.54, hTorso * 1.0],
    ], segs);
    addPart(buckets.matte, torsoLathe, pal.matte, 0, K.hipY, 0, 1.0, 1.0, depthRatio, 0, 0, 0, [0.74, 1.0]);
    torsoLathe.dispose();

    // Sculpted collar / cowl
    const collar = SCULPT.torus(rc * 0.48, arch === 'A3_PHANTOM' ? 0.075 : 0.055, segs);
    addPart(buckets.matte, collar, pal.trim, 0, K.neckY - 0.04, 0.01, 1.05, 0.95, 1.0, Math.PI * 0.5, 0, 0, [0.80, 1.0]);
    collar.dispose();

    // Waist belt + metallic clasp
    const belt = SCULPT.taperCyl(rw * 1.04, rw * 1.06, 0.09, segs);
    addPart(buckets.matte, belt, DARK_TRIM, 0, K.hipY + hTorso * 0.16, 0, 1.02, 1, depthRatio * 1.04, 0, 0, 0, [0.74, 0.94]);
    belt.dispose();

    if (!lite) {
      // Sculpted open lapels / harness accent
      const lapel = SCULPT.wedge(0.11, hTorso * 0.44, 0.05);
      addPart(buckets.matte, lapel, pal.trim, 0.10, midY + 0.08, rc * depthRatio * 0.92, 1, 1, 1, 0, 0, -0.22);
      addPart(buckets.matte, lapel, pal.trim, -0.10, midY + 0.08, rc * depthRatio * 0.92, 1, 1, 1, 0, 0, 0.22);
      lapel.dispose();

      // Subtle office lanyard / chest accent badge
      const badge = SCULPT.bevelBox(0.11, 0.14, 0.03, 0.01);
      addPart(buckets.accent, badge, pal.accent, 0.12, midY + 0.06, rc * depthRatio + 0.03, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
      badge.dispose();
    }

    // Archetype-specific dorsal harness or shoulder strap
    if (arch === 'A5_MARKSMAN') {
      const mount = SCULPT.bevelBox(0.16, 0.10, 0.16, 0.02);
      addPart(buckets.metal, mount, pal.metal, K.shX * 0.72, K.shY + 0.06, -0.02, 1, 1, 1, 0, 0, -0.15);
      mount.dispose();
    } else if (arch === 'A6_PACK_SUPPORT') {
      const strap = SCULPT.bevelBox(0.08, hTorso * 0.62, 0.34, 0.015);
      addPart(buckets.metal, strap, DARK_TRIM, 0.18, midY + 0.06, 0, 1, 1, 1);
      addPart(buckets.metal, strap, DARK_TRIM, -0.18, midY + 0.06, 0, 1, 1, 1);
      strap.dispose();
    }
  }
}

function buildDefaultArm(upperBuckets, foreBuckets, ctx) {
  const { K, pal, lite } = ctx;
  const segs = lite ? 6 : 8;
  const arch = K.id;
  const el = K.elbowY;
  const fl = K.forearmLen;

  if (arch === 'A7_CHASSIS_MECH') {
    // Articulated servo arm with spherical shoulder/elbow joints and twin claw
    const shJoint = SCULPT.capsule(0.11, 0.04, segs);
    addPart(upperBuckets.metal, shJoint, pal.metal, 0, -0.02, 0, 1, 1, 1);
    shJoint.dispose();

    const strut = SCULPT.taperCyl(0.065, 0.055, el * 0.85, segs);
    addPart(upperBuckets.matte, strut, pal.matte, 0, -el * 0.52, 0, 1, 1, 1);
    strut.dispose();

    const elJoint = SCULPT.capsule(0.075, 0.02, segs);
    addPart(foreBuckets.metal, elJoint, pal.metal, 0, 0, 0, 1, 1, 1);
    elJoint.dispose();

    const fStrut = SCULPT.taperCyl(0.06, 0.075, fl * 0.74, segs);
    addPart(foreBuckets.matte, fStrut, pal.trim, 0, -fl * 0.42, 0, 1, 1, 1);
    fStrut.dispose();

    const claw = SCULPT.wedge(0.10, 0.15, 0.07);
    addPart(foreBuckets.metal, claw, pal.metal, 0.05, -fl * 0.86, 0.02, 1, 1, 1, Math.PI, 0, 0.18);
    addPart(foreBuckets.metal, claw, pal.metal, -0.05, -fl * 0.86, 0.02, 1, 1, 1, Math.PI, 0, -0.18);
    claw.dispose();
    return;
  }

  const bulk = arch === 'A1_BULWARK' ? 1.32 : arch === 'A3_PHANTOM' ? 0.84 : arch === 'A4_COAT_MAGE' ? 0.86 : 1.0;

  // Shoulder cap + tapered upper sleeve
  const shCap = SCULPT.dome(0.115 * bulk, segs);
  addPart(upperBuckets.matte, shCap, pal.matte, 0, -0.02, 0, 1, 0.9, 1, 0, 0, 0, [0.80, 1.0]);
  shCap.dispose();

  const uSleeve = SCULPT.taperCyl(0.105 * bulk, 0.088 * bulk, el, segs);
  addPart(upperBuckets.matte, uSleeve, pal.matte, 0, -el * 0.52, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.98]);
  uSleeve.dispose();

  // Forearm sleeve / cuff + sculpted hand
  const fSleeve = SCULPT.taperCyl(0.086 * bulk, 0.070 * bulk, fl * 0.72, segs);
  addPart(foreBuckets.matte, fSleeve, arch === 'A2_STRIKER' ? pal.skin : pal.trim, 0, -fl * 0.36, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.98]);
  fSleeve.dispose();

  if (!lite) {
    const cuff = SCULPT.torus(0.074 * bulk, 0.020, segs);
    addPart(foreBuckets.metal, cuff, pal.metal, 0, -fl * 0.66, 0, 1, 1, 1, Math.PI * 0.5, 0, 0);
    cuff.dispose();
  }

  const hand = SCULPT.capsule(0.068 * bulk, 0.055, segs);
  addPart(foreBuckets.matte, hand, arch === 'A1_BULWARK' ? DARK_TRIM : pal.skin, 0, -fl * 0.86, 0.015, 1.0, 1.0, 1.12, 0, 0, 0, [0.80, 1.0]);
  hand.dispose();
}

function buildDefaultLeg(thighBuckets, shinBuckets, ctx) {
  const { K, pal, lite } = ctx;
  if (K.hasChassis) return; // A7_CHASSIS_MECH rides on chassisBase instead of humanoid legs

  const segs = lite ? 6 : 8;
  const arch = K.id;
  const ky = K.kneeY;
  const sl = K.shinLen;
  const bulk = arch === 'A1_BULWARK' ? 1.32 : arch === 'A3_PHANTOM' ? 0.84 : arch === 'A4_COAT_MAGE' ? 0.86 : 1.0;
  const pantsCol = shadeColor(pal.hair, 0.92);

  // Tapered thigh
  const thigh = SCULPT.taperCyl(0.125 * bulk, 0.102 * bulk, ky, segs);
  addPart(thighBuckets.matte, thigh, pantsCol, 0, -ky * 0.5, 0, 1, 1, 1.04, 0, 0, 0, [0.72, 0.96]);
  thigh.dispose();

  // Shin + knee pad (if marksman/bulwark)
  const shinH = Math.max(0.12, sl - 0.11);
  const shin = SCULPT.taperCyl(0.098 * bulk, 0.082 * bulk, shinH, segs);
  addPart(shinBuckets.matte, shin, pantsCol, 0, -shinH * 0.5, 0, 1, 1, 1.02, 0, 0, 0, [0.72, 0.95]);
  shin.dispose();

  if (!lite && (arch === 'A1_BULWARK' || arch === 'A5_MARKSMAN')) {
    const kpad = SCULPT.dome(0.08 * bulk, 6);
    addPart(shinBuckets.metal, kpad, pal.metal, 0, -0.02, 0.075 * bulk, 1, 0.95, 0.65, Math.PI * 0.5, 0, 0);
    kpad.dispose();
  }

  // Sculpted boot whose sole sits strictly at y = -sl (world y = 0.00)
  const bootH = 0.11;
  const bootY = -sl + bootH * 0.5;
  const boot = SCULPT.bevelBox(0.16 * bulk, bootH, 0.30 * bulk, 0.032);
  addPart(shinBuckets.matte, boot, DARK_TRIM, 0, bootY, 0.055 * bulk, 1, 1, 1, 0, 0, 0, [0.70, 0.98]);
  boot.dispose();

  if (!lite) {
    const toeTrim = SCULPT.bevelBox(0.145 * bulk, 0.032, 0.10 * bulk, 0.012);
    addPart(shinBuckets.metal, toeTrim, pal.accent, 0, -sl + 0.02, 0.14 * bulk, 1, 1, 1, 0, 0, 0, [0.85, 1.0]);
    toeTrim.dispose();
  }
}

function buildDefaultSecondary(sec, ctx) {
  const { K, pal, lite, profile } = ctx;
  const segs = lite ? 6 : 10;
  const arch = K.id;
  const locoMode = (profile && profile.locomotionMode) || K.locomotionMode;

  if (arch === 'A3_PHANTOM') {
    // Twin forked stealth scarf / hood tails
    const tail = SCULPT.wedge(0.18, 0.62, 0.06);
    addPart(sec.coatL.matte, tail, pal.matte, 0.06, -0.30, -0.04, 1, 1, 1, 0.18, 0.14, 0.12, [0.72, 1.0]);
    addPart(sec.coatR.matte, tail, pal.trim, -0.06, -0.30, -0.04, 1, 1, 1, 0.18, -0.14, -0.12, [0.72, 1.0]);
    if (!lite) {
      const trim = SCULPT.bevelBox(0.12, 0.05, 0.03, 0.01);
      addPart(sec.coatL.accent, trim, pal.accent, 0.08, -0.54, -0.08, 1, 1, 1, 0.18, 0.14, 0.12, [0.95, 1.0]);
      addPart(sec.coatR.accent, trim, pal.accent, -0.08, -0.54, -0.08, 1, 1, 1, 0.18, -0.14, -0.12, [0.95, 1.0]);
      trim.dispose();
    }
    tail.dispose();
  } else if (arch === 'A4_COAT_MAGE') {
    // Flared split cardigan / trench-coat skirts
    const skirt = SCULPT.wedge(0.32, 0.66, 0.10);
    addPart(sec.coatL.matte, skirt, pal.matte, 0.04, -0.32, -0.02, 1, 1, 1.15, 0.10, 0.28, 0.12, [0.72, 0.98]);
    addPart(sec.coatR.matte, skirt, pal.matte, -0.04, -0.32, -0.02, 1, 1, 1.15, 0.10, -0.28, -0.12, [0.72, 0.98]);
    skirt.dispose();

    // Floating orbiting tech-focus hologram ring + core
    const ring = SCULPT.torus(0.15, 0.022, segs);
    const core = SCULPT.bevelBox(0.11, 0.11, 0.11, 0.025);
    addPart(sec.orbitFocus.metal, ring, pal.metal, 0, 0, 0, 1, 1, 1, 0.6, 0.4, 0);
    addPart(sec.orbitFocus.accent, core, pal.accent, 0, 0, 0, 1, 1, 1, 0.78, 0.78, 0, [0.95, 1.0]);
    ring.dispose();
    core.dispose();
  } else if (arch === 'A6_PACK_SUPPORT') {
    // Prominent dorsal utility backpack with twin side canisters + antenna
    const pack = SCULPT.bevelBox(0.46, 0.52, 0.28, 0.06);
    addPart(sec.packRig.matte, pack, pal.trim, 0, 0, -0.12, 1, 1, 1, 0, 0, 0, [0.74, 1.0]);
    pack.dispose();

    const tank = SCULPT.taperCyl(0.085, 0.085, 0.44, segs);
    addPart(sec.packRig.metal, tank, pal.metal, 0.26, -0.02, -0.12, 1, 1, 1);
    addPart(sec.packRig.metal, tank, pal.metal, -0.26, -0.02, -0.12, 1, 1, 1);
    tank.dispose();

    const bar = SCULPT.bevelBox(0.30, 0.07, 0.05, 0.012);
    addPart(sec.packRig.accent, bar, pal.accent, 0, 0.14, -0.27, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    bar.dispose();

    if (!lite) {
      const ant = SCULPT.taperCyl(0.012, 0.02, 0.36, 6);
      const led = SCULPT.dome(0.036, 6);
      addPart(sec.packRig.metal, ant, pal.metal, 0.16, 0.42, -0.12, 1, 1, 1);
      addPart(sec.packRig.accent, led, pal.accent, 0.16, 0.60, -0.12, 1, 1.1, 1, 0, 0, 0, [0.95, 1.0]);
      ant.dispose();
      led.dispose();
    }
  } else if (arch === 'A7_CHASSIS_MECH') {
    // Dorsal heat-sink pack
    const vent = SCULPT.bevelBox(0.44, 0.40, 0.18, 0.04);
    addPart(sec.packRig.metal, vent, pal.metal, 0, -0.02, -0.08, 1, 1, 1);
    vent.dispose();

    if (locoMode === 'wheeled') {
      // Tri-wheel rolling tech chassis (grounded at y = 0.00)
      const deck = SCULPT.taperCyl(0.34, 0.42, 0.14, segs);
      addPart(sec.chassisBase.matte, deck, DARK_TRIM, 0, 0.32, 0, 1, 1, 1);
      deck.dispose();

      const wheel = SCULPT.taperCyl(0.16, 0.16, 0.09, segs);
      const hub = SCULPT.taperCyl(0.08, 0.08, 0.105, 6);
      const wheelPos = [
        [0, 0.16, 0.32],
        [0.28, 0.16, -0.22],
        [-0.28, 0.16, -0.22],
      ];
      for (let i = 0; i < 3; i++) {
        const [wx, wy, wz] = wheelPos[i];
        addPart(sec.chassisBase.matte, wheel, 0x1b1e26, wx, wy, wz, 1, 1, 1, 0, 0, Math.PI * 0.5);
        addPart(sec.chassisBase.metal, hub, pal.metal, wx, wy, wz, 1, 1, 1, 0, 0, Math.PI * 0.5);
      }
      wheel.dispose();
      hub.dispose();
    } else {
      // Hovering thruster ring base
      const ring = SCULPT.torus(0.38, 0.085, segs);
      addPart(sec.chassisBase.metal, ring, pal.metal, 0, 0.24, 0, 1, 1, 1, Math.PI * 0.5, 0, 0);
      ring.dispose();

      const skirt = SCULPT.taperCyl(0.28, 0.38, 0.24, segs);
      addPart(sec.chassisBase.matte, skirt, pal.trim, 0, 0.42, 0, 1, 1, 1);
      skirt.dispose();

      const glow = SCULPT.taperCyl(0.26, 0.12, 0.12, segs);
      addPart(sec.chassisBase.accent, glow, pal.accent, 0, 0.16, 0, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
      glow.dispose();
    }
  } else if (arch === 'A8_MOBILITY_RIDER') {
    // Compact dorsal courier/equipment rack
    const pack = SCULPT.bevelBox(0.42, 0.44, 0.24, 0.05);
    addPart(sec.packRig.matte, pack, pal.matte, 0, 0.02, -0.10, 1, 1, 1);
    pack.dispose();

    const strip = SCULPT.bevelBox(0.32, 0.06, 0.04, 0.01);
    addPart(sec.packRig.accent, strip, pal.accent, 0, 0.14, -0.23, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    strip.dispose();

    if (locoMode === 'scooter') {
      // Sculpted electric kick-scooter under rider boots
      const deck = SCULPT.bevelBox(0.34, 0.07, 0.94, 0.025);
      addPart(sec.vehicle.matte, deck, pal.matte, 0, 0.14, 0.02, 1, 1, 1);
      deck.dispose();

      const wheel = SCULPT.taperCyl(0.14, 0.14, 0.08, segs);
      const hub = SCULPT.taperCyl(0.065, 0.065, 0.095, 6);
      addPart(sec.vehicle.matte, wheel, DARK_TRIM, 0, 0.14, 0.48, 1, 1, 1, 0, 0, Math.PI * 0.5);
      addPart(sec.vehicle.matte, wheel, DARK_TRIM, 0, 0.14, -0.44, 1, 1, 1, 0, 0, Math.PI * 0.5);
      addPart(sec.vehicle.metal, hub, pal.metal, 0, 0.14, 0.48, 1, 1, 1, 0, 0, Math.PI * 0.5);
      addPart(sec.vehicle.metal, hub, pal.metal, 0, 0.14, -0.44, 1, 1, 1, 0, 0, Math.PI * 0.5);
      wheel.dispose();
      hub.dispose();

      const stem = SCULPT.taperCyl(0.032, 0.04, 0.88, 8);
      addPart(sec.vehicle.metal, stem, pal.metal, 0, 0.56, 0.42, 1, 1, 1, -0.18, 0, 0);
      stem.dispose();

      const bar = SCULPT.capsule(0.032, 0.48, 6);
      addPart(sec.vehicle.matte, bar, DARK_TRIM, 0, 0.96, 0.34, 1, 1, 1, 0, 0, Math.PI * 0.5);
      bar.dispose();

      const lamp = SCULPT.dome(0.065, 8);
      addPart(sec.vehicle.accent, lamp, pal.accent, 0, 0.90, 0.42, 1, 1, 1, Math.PI * 0.5, 0, 0, [0.95, 1.0]);
      lamp.dispose();
    }
  }
}

function computeTipFromGeo(geo, fallback) {
  if (Array.isArray(fallback) && fallback.length === 3) {
    return [fallback[0], fallback[1], fallback[2]];
  }
  if (!geo) return [0, 0.54, 0];
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb || bb.isEmpty()) return [0, 0.54, 0];
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cy = (bb.min.y + bb.max.y) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  if (bb.max.y >= bb.max.z && bb.max.y > 0.08) return [cx, bb.max.y, cz];
  if (bb.max.z > 0.08) return [cx, cy, bb.max.z];
  return [0, 0.54, 0];
}

function buildSecondaryMap(secBuckets, lite) {
  return {
    coatL: mergeRoleBuckets(secBuckets.coatL.matte, secBuckets.coatL.metal, secBuckets.coatL.accent, lite),
    coatR: mergeRoleBuckets(secBuckets.coatR.matte, secBuckets.coatR.metal, secBuckets.coatR.accent, lite),
    packRig: mergeRoleBuckets(secBuckets.packRig.matte, secBuckets.packRig.metal, secBuckets.packRig.accent, lite),
    orbitFocus: mergeRoleBuckets(secBuckets.orbitFocus.matte, secBuckets.orbitFocus.metal, secBuckets.orbitFocus.accent, lite),
    chassisBase: mergeRoleBuckets(secBuckets.chassisBase.matte, secBuckets.chassisBase.metal, secBuckets.chassisBase.accent, lite),
    vehicle: mergeRoleBuckets(secBuckets.vehicle.matte, secBuckets.vehicle.metal, secBuckets.vehicle.accent, lite),
  };
}

function createSecondaryBuckets() {
  return {
    coatL: createBuckets(),
    coatR: createBuckets(),
    packRig: createBuckets(),
    orbitFocus: createBuckets(),
    chassisBase: createBuckets(),
    vehicle: createBuckets(),
  };
}

/**
 * Build (or fetch cached) sculpted BufferGeometries for a champion + LOD tier.
 */
export function buildArchetypeGeos(champId, kindOrArch, legacyPal, variant = '', lite = false) {
  const profile = getChampionProfile(champId);
  const archId = resolveArchetype((profile && profile.archetype) || kindOrArch);
  const cacheKey = `${champId}:${archId}:${variant || ''}:${lite ? '1' : '0'}`;
  const cached = _geoCache.get(cacheKey);
  if (cached) return cached;

  const K = ARCHETYPE_METRICS[archId];
  const pal = resolvePalette(champId, legacyPal, profile);
  const baseCtx = { id: champId, K, pal, lite, stance: 'default', variant, profile };

  // 1. Torso
  const torsoB = createBuckets();
  const torsoReplaced = profile && profile.buildTorso ? profile.buildTorso(torsoB, baseCtx, SCULPT, addPart) : false;
  if (torsoReplaced !== true) buildDefaultTorso(torsoB, baseCtx);

  // 2. Head
  const headB = createBuckets();
  const headReplaced = profile && profile.buildHead ? profile.buildHead(headB, baseCtx, SCULPT, addPart) : false;
  if (headReplaced !== true) {
    if (K.id === 'A7_CHASSIS_MECH') buildMechHead(headB, baseCtx);
    else {
      const wMul = K.id === 'A1_BULWARK' ? 1.12 : K.id === 'A6_PACK_SUPPORT' ? 1.06 : 1.0;
      const hMul = K.id === 'A4_COAT_MAGE' ? 1.06 : 1.0;
      buildHumanoidHead(headB, baseCtx, wMul, hMul);
    }
  }

  // 3. Arms (articulated upper + forearm)
  const armLB = createBuckets();
  const foreLB = createBuckets();
  const armRB = createBuckets();
  const foreRB = createBuckets();
  const armLCtx = { ...baseCtx, side: 'L' };
  const armRCtx = { ...baseCtx, side: 'R' };
  const armLReplaced = profile && profile.buildArms ? profile.buildArms(armLB, armLCtx, SCULPT, addPart) : false;
  if (armLReplaced !== true) buildDefaultArm(armLB, foreLB, armLCtx);
  const armRReplaced = profile && profile.buildArms ? profile.buildArms(armRB, armRCtx, SCULPT, addPart) : false;
  if (armRReplaced !== true) buildDefaultArm(armRB, foreRB, armRCtx);

  // 4. Legs (articulated thigh + shin)
  const legLB = createBuckets();
  const shinLB = createBuckets();
  const legRB = createBuckets();
  const shinRB = createBuckets();
  const legLCtx = { ...baseCtx, side: 'L' };
  const legRCtx = { ...baseCtx, side: 'R' };
  const legLReplaced = profile && profile.buildLegs ? profile.buildLegs(legLB, legLCtx, SCULPT, addPart) : false;
  if (legLReplaced !== true) buildDefaultLeg(legLB, shinLB, legLCtx);
  const legRReplaced = profile && profile.buildLegs ? profile.buildLegs(legRB, legRCtx, SCULPT, addPart) : false;
  if (legRReplaced !== true) buildDefaultLeg(legRB, shinRB, legRCtx);

  // 5. Secondary rigs (coatL, coatR, packRig, orbitFocus, chassisBase, vehicle)
  const secB = createSecondaryBuckets();
  const secReplaced = profile && profile.buildSecondary ? profile.buildSecondary(secB, baseCtx, SCULPT, addPart) : false;
  const hasCustomSec = Object.values(secB).some(
    (b) => b.matte.length > 0 || b.metal.length > 0 || b.accent.length > 0
  );
  if (secReplaced !== true && !hasCustomSec) buildDefaultSecondary(secB, baseCtx);

  // 6. Default Weapons & Back Prop
  const wRB = createBuckets();
  const wLB = createBuckets();
  const bpB = createBuckets();
  if (profile && profile.buildWeaponR) profile.buildWeaponR(wRB, baseCtx, SCULPT, addPart);
  if (profile && profile.buildWeaponL) profile.buildWeaponL(wLB, baseCtx, SCULPT, addPart);
  if (profile && profile.buildBackProp) profile.buildBackProp(bpB, baseCtx, SCULPT, addPart);

  const defWeaponR = mergeRoleBuckets(wRB.matte, wRB.metal, wRB.accent, lite);
  const defWeaponL = mergeRoleBuckets(wLB.matte, wLB.metal, wLB.accent, lite);
  const defBackProp = mergeRoleBuckets(bpB.matte, bpB.metal, bpB.accent, lite);

  const stances = {
    default: {
      weaponR: defWeaponR,
      weaponL: defWeaponL,
      backProp: defBackProp,
      secondary: null,
      tipOffset: computeTipFromGeo(defWeaponR, profile && profile.weaponTipOffset),
      accentColor: pal.accent,
      emissiveIdle: pal.emissiveIdle,
    },
  };

  // 7. Pre-built toggleable stance variants (zero runtime rebuilds)
  if (profile && profile.buildStances) {
    for (const stanceKey of Object.keys(profile.buildStances)) {
      const def = profile.buildStances[stanceKey];
      if (!def) continue;
      const stCtx = { ...baseCtx, stance: stanceKey };
      const swRB = createBuckets();
      const swLB = createBuckets();
      const sbpB = createBuckets();
      if (def.weaponR) def.weaponR(swRB, stCtx, SCULPT, addPart);
      if (def.weaponL) def.weaponL(swLB, stCtx, SCULPT, addPart);
      if (def.backProp) def.backProp(sbpB, stCtx, SCULPT, addPart);

      const stWeaponR = mergeRoleBuckets(swRB.matte, swRB.metal, swRB.accent, lite);
      const stWeaponL = mergeRoleBuckets(swLB.matte, swLB.metal, swLB.accent, lite);
      const stBackProp = mergeRoleBuckets(sbpB.matte, sbpB.metal, sbpB.accent, lite);

      let stSec = null;
      if (def.secondary) {
        const stSecB = createSecondaryBuckets();
        def.secondary(stSecB, stCtx, SCULPT, addPart);
        stSec = buildSecondaryMap(stSecB, lite);
      }

      stances[stanceKey] = {
        weaponR: stWeaponR,
        weaponL: stWeaponL,
        backProp: stBackProp,
        secondary: stSec,
        tipOffset: computeTipFromGeo(
          stWeaponR || defWeaponR,
          def.weaponTipOffset || (profile && profile.weaponTipOffset)
        ),
        accentColor: def.accentColor !== undefined ? def.accentColor : pal.accent,
        emissiveIdle: def.emissiveIdle !== undefined ? Math.min(0.85, def.emissiveIdle) : pal.emissiveIdle,
      };
    }
  }

  // On lite LOD1 (low / mobile), bake static forearms & shins into upper arms & thighs
  // so empty pivot groups preserve exact handslot / weapon_tip sockets with 4 fewer draw calls.
  if (lite) {
    mergeBucketTranslated(armLB, foreLB, -K.elbowY);
    mergeBucketTranslated(armRB, foreRB, -K.elbowY);
    mergeBucketTranslated(legLB, shinLB, -K.kneeY);
    mergeBucketTranslated(legRB, shinRB, -K.kneeY);
  }

  const entry = {
    K,
    archId,
    pal,
    profile,
    scale: (profile && Array.isArray(profile.scale)) ? profile.scale : [1, 1],
    limbs: {
      torso: mergeRoleBuckets(torsoB.matte, torsoB.metal, torsoB.accent, lite),
      head: mergeRoleBuckets(headB.matte, headB.metal, headB.accent, lite),
      armL: mergeRoleBuckets(armLB.matte, armLB.metal, armLB.accent, lite),
      forearmL: lite ? null : mergeRoleBuckets(foreLB.matte, foreLB.metal, foreLB.accent, lite),
      armR: mergeRoleBuckets(armRB.matte, armRB.metal, armRB.accent, lite),
      forearmR: lite ? null : mergeRoleBuckets(foreRB.matte, foreRB.metal, foreRB.accent, lite),
      legL: mergeRoleBuckets(legLB.matte, legLB.metal, legLB.accent, lite),
      shinL: lite ? null : mergeRoleBuckets(shinLB.matte, shinLB.metal, shinLB.accent, lite),
      legR: mergeRoleBuckets(legRB.matte, legRB.metal, legRB.accent, lite),
      shinR: lite ? null : mergeRoleBuckets(shinRB.matte, shinRB.metal, shinRB.accent, lite),
    },
    secondary: buildSecondaryMap(secB, lite),
    stances,
  };

  _geoCache.set(cacheKey, entry);
  return entry;
}
