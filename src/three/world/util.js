// world/util.js - vertex-colored sculpting and PBR geometry helpers shared by world modules (build-time only).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { injectWorldFogOfWar } from './vision.js';

export const WORLD_AGLOW_CACHE_KEY = 'world-aglow-pbr-v1';

/**
 * Shared PBR material with sub-threshold vertex-driven emissive glow (< 0.85 linear)
 * and optional world Fog of War injection. Shared cache key deduplicates WebGL programs
 * across props.js, camps.js, and relics.js.
 */
export function makeWorldGlowMaterial(roughness, metalness, visionUniforms = null) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness,
  });
  mat.customProgramCacheKey = () => WORLD_AGLOW_CACHE_KEY;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += min(vColor.rgb * vGlow, vec3(0.82));');
  };
  if (visionUniforms) injectWorldFogOfWar(mat, visionUniforms);
  return mat;
}

export const col = (g, hex) => {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r;
    a[i * 3 + 1] = c.g;
    a[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};

export const box = (w, h, d, x, y, z, hex, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  return col(g.translate(x, y, z), hex);
};

export const ball = (r, x, y, z, hex, sx = 1, sy = 1, sz = 1) =>
  col(new THREE.IcosahedronGeometry(r, 0).scale(sx, sy, sz).translate(x, y, z), hex);

export const cyl = (r, h, x, y, z, hex, seg = 8) =>
  col(new THREE.CylinderGeometry(r, r, h, seg).translate(x, y, z), hex);

/** Tapered cylinder / frustum primitive (top radius rt, bottom radius rb). */
export const taperCyl = (rt, rb, h, x = 0, y = 0, z = 0, hex = 0xffffff, seg = 8) =>
  col(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), hex);

/**
 * Chamfered architectural box centered at (x, y, z) with outer dimensions (w, h, d).
 * Falls back to box() when bevel is negligible. Uses standard Three.js r160 ExtrudeGeometry.
 */
export function bevelBox(w, h, d, bevel = 0.04, x = 0, y = 0, z = 0, hex = 0xffffff, ry = 0, rz = 0) {
  const b = Math.min(Math.max(0, bevel || 0), w * 0.4, h * 0.4, d * 0.4);
  if (b <= 1e-4) return box(w, h, d, x, y, z, hex, ry, rz);

  const hw = Math.max(1e-4, w * 0.5 - b);
  const hh = Math.max(1e-4, h * 0.5 - b);
  const depth = Math.max(1e-4, d - 2 * b);

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: 0,
    bevelSegments: 1,
    curveSegments: 1,
  });
  g.translate(0, 0, -depth * 0.5);
  g.computeVertexNormals();
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  return col(g.translate(x, y, z), hex);
}

/**
 * Bake smooth vertical ambient occlusion into a geometry's vertex color attribute.
 * Darkens vertices near yMin toward minAO and leaves vertices at/above yMax at maxAO.
 */
export function bakeVerticalAO(geo, yMin = 0, yMax = 1, minAO = 0.48, maxAO = 1.0) {
  if (!geo || !geo.attributes || !geo.attributes.position) return geo;
  const pos = geo.attributes.position;
  const n = pos.count;
  let colAttr = geo.attributes.color;
  if (!colAttr) {
    const arr = new Float32Array(n * 3);
    arr.fill(1);
    colAttr = new THREE.BufferAttribute(arr, 3);
    geo.setAttribute('color', colAttr);
  }
  const span = Math.max(1e-5, yMax - yMin);
  const cArr = colAttr.array;
  for (let i = 0; i < n; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - yMin) / span));
    const s = t * t * (3 - 2 * t);
    const ao = minAO + (maxAO - minAO) * s;
    const o = i * 3;
    cArr[o] *= ao;
    cArr[o + 1] *= ao;
    cArr[o + 2] *= ao;
  }
  colAttr.needsUpdate = true;
  return geo;
}

function mergeList(parts, mergeGeometries) {
  if (!parts || parts.length === 0) return null;
  let allHaveUv = true;
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i].attributes.uv) { allHaveUv = false; break; }
  }
  const temps = [];
  const norm = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.color) col(g, 0xffffff);
    if (!allHaveUv && g.attributes.uv) g.deleteAttribute('uv');
    temps.push(g);
    return g;
  });
  const merged = mergeGeometries(norm);
  for (let i = 0; i < temps.length; i++) temps[i].dispose();
  for (let i = 0; i < parts.length; i++) parts[i].dispose();
  return merged;
}

/** Merge vertex-colored parts into one Lambert mesh (1 draw call). */
export function mergeParts(parts, mergeGeometries) {
  const g = mergeList(parts, mergeGeometries);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

/**
 * Merge vertex-colored parts grouped by PBR material role (matte, brushed metal, non-blooming LED accent).
 * Returns a THREE.Group containing only non-empty role meshes (up to 3 draw calls total).
 */
export function mergePbrParts(matteList, metalList, accentList, mergeGeometries, opts = {}) {
  const group = new THREE.Group();
  const lite = !!opts.lite;
  const mats = opts.materials || {};
  const castShadow = opts.castShadow !== false;
  const receiveShadow = opts.receiveShadow !== false;

  let matte = null;
  let metal = null;
  let accent = null;

  if (matteList && matteList.length > 0) {
    const g = mergeList(matteList, mergeGeometries);
    if (g) {
      const m = mats.matte || (lite
        ? new THREE.MeshLambertMaterial({ vertexColors: true })
        : new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.78,
          metalness: 0.08,
          envMapIntensity: 0.65,
        }));
      matte = new THREE.Mesh(g, m);
      matte.name = 'pbr-matte';
      matte.castShadow = castShadow;
      matte.receiveShadow = receiveShadow;
      group.add(matte);
    }
  }

  if (metalList && metalList.length > 0) {
    const g = mergeList(metalList, mergeGeometries);
    if (g) {
      const m = mats.metal || (lite
        ? new THREE.MeshLambertMaterial({ vertexColors: true })
        : new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.38,
          metalness: 0.72,
          envMapIntensity: 0.95,
        }));
      metal = new THREE.Mesh(g, m);
      metal.name = 'pbr-metal';
      metal.castShadow = castShadow;
      metal.receiveShadow = receiveShadow;
      group.add(metal);
    }
  }

  if (accentList && accentList.length > 0) {
    const g = mergeList(accentList, mergeGeometries);
    if (g) {
      // Calibrated unlit vertex-colored accent (scalar 0xdcdcdc keeps linear luminance < 0.90, zero bloom bleed)
      const m = mats.accent || new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: 0xdcdcdc,
        toneMapped: true,
      });
      accent = new THREE.Mesh(g, m);
      accent.name = 'pbr-accent';
      accent.castShadow = false;
      accent.receiveShadow = false;
      group.add(accent);
    }
  }

  group.userData = { matte, metal, accent };
  return group;
}
