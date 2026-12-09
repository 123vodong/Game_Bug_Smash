// units/geo.js - Shared procedural-geometry helpers, baked vertex AO, and unit-FX shader patch.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// Per-vertex attribute aFx = (sway, glow, spin, phase):
//   sway  : |sway| <= 1.5 -> leg scuttle / wing flutter; |sway| > 1.8 -> 14 Hz stepped horizontal phase-jitter
//   glow  : > 0 steady linear emissive (x diffuse = team tinted); < 0 blinking LED / Heisenbug flicker (phase >= 10 -> 12 Hz quantized)
//   spin  : > 0 stepped 2 Hz Z-axis clock-hand rotation around (0, CLOCK_Y); < 0 continuous Y-axis spin around (0, y, 0)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FX = { uT: { value: 0 } }; // sim time in seconds, updated once per sync()
export const CLOCK_Y = 0.62;

/** Detect global high-contrast colorblind mode class toggled on document.body. */
export function isColorblindMode() {
  return typeof document !== 'undefined' && !!document.body && document.body.classList.contains('bs-colorblind');
}

/** Unified relative team palette (consistent across rings, Fresnel rims, HP bars, minions, towers, lasers). */
export const TEAM_PALETTE_STD = Object.freeze({
  local: 0x39e8ff,
  ally: 0x5fe36a,
  allyUnit: 0x39a8ff,
  allyBody: 0xa4c6ff,
  enemy: 0xff3b52,
  enemyDanger: 0xff2238,
  enemyBody: 0xffaeb8,
  neutral: 0xffd23f,
  bush: 0x34d399,
  stealth: 0xa78bfa,
});

export const TEAM_PALETTE_CB = Object.freeze({
  local: 0xf0e442,
  ally: 0x39a8ff,
  allyUnit: 0x39a8ff,
  allyBody: 0x9cd4ff,
  enemy: 0xffaa00,
  enemyDanger: 0xff7a00,
  enemyBody: 0xffcf88,
  neutral: 0xd9b3ff,
  bush: 0x56b4e9,
  stealth: 0xc4b5fd,
});

export function getTeamPalette(cb = isColorblindMode()) {
  return cb ? TEAM_PALETTE_CB : TEAM_PALETTE_STD;
}

const _col = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();

export function paint(g, hex, sway = 0, glow = 0, hand = 0, phase = 0) {
  _col.set(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  const f = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    a[i * 3] = _col.r;
    a[i * 3 + 1] = _col.g;
    a[i * 3 + 2] = _col.b;
    f[i * 4] = sway;
    f[i * 4 + 1] = glow;
    f[i * 4 + 2] = hand;
    f[i * 4 + 3] = phase;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.setAttribute('aFx', new THREE.BufferAttribute(f, 4));
  return g;
}

/**
 * Bake grounded ambient occlusion and subtle top-down directional value shaping into vertex colors.
 * Leaves emissive vertices (aFx.y !== 0) crisp and un-darkened.
 */
export function bakeAO(g, yMin = 0, yMax = 0.7, floorAo = 0.62) {
  const pos = g.attributes.position;
  const col = g.attributes.color;
  const fx = g.attributes.aFx;
  if (!pos || !col) return g;
  if (!g.attributes.normal) g.computeVertexNormals();
  const nrm = g.attributes.normal;
  const span = Math.max(0.05, yMax - yMin);
  for (let i = 0; i < pos.count; i++) {
    if (fx && Math.abs(fx.getY(i)) > 0.01) continue;
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - yMin) / span));
    const ny = nrm ? nrm.getY(i) : 0;
    const hAo = floorAo + (1 - floorAo) * Math.sqrt(t);
    const nAo = 0.86 + 0.16 * Math.max(-1, Math.min(1, ny));
    const factor = Math.max(0.45, Math.min(1.06, hAo * nAo));
    col.setXYZ(
      i,
      Math.min(1, col.getX(i) * factor),
      Math.min(1, col.getY(i) * factor),
      Math.min(1, col.getZ(i) * factor),
    );
  }
  col.needsUpdate = true;
  return g;
}

export function merge(list) {
  return mergeGeometries(list.map((g) => {
    const x = g.index ? g.toNonIndexed() : g;
    x.deleteAttribute('uv');
    return x;
  }));
}

export const bx = (w, h, d, x, y, z, c, ...fx) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, ...fx);
export const sp = (r, x, y, z, c, ...fx) => paint(new THREE.SphereGeometry(r, 8, 6).translate(x, y, z), c, ...fx);
export const ell = (r, sx, sy, sz, x, y, z, c, ...fx) => paint(new THREE.SphereGeometry(r, 10, 7).scale(sx, sy, sz).translate(x, y, z), c, ...fx);

export function cyl(rt, rb, h, x, y, z, c, seg = 8, rx = 0, ry = 0, rz = 0, ...fx) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return paint(g, c, ...fx);
}

export function cone(r, h, x, y, z, c, seg = 6, rx = 0, ry = 0, rz = 0, ...fx) {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return paint(g, c, ...fx);
}

export function torus(R, tube, x, y, z, c, rSeg = 6, tSeg = 14, rx = 0, ry = 0, rz = 0, ...fx) {
  const g = new THREE.TorusGeometry(R, tube, rSeg, tSeg);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return paint(g, c, ...fx);
}

export function oct(r, sx, sy, sz, x, y, z, c, ...fx) {
  return paint(new THREE.OctahedronGeometry(r, 0).scale(sx, sy, sz).translate(x, y, z), c, ...fx);
}

/** Chamfered octagonal prism (beveled non-boxy machined block for racks, plinths, and casings). */
export function chamferBox(w, h, d, x, y, z, c, bevel = 0.08, ...fx) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const b = Math.min(bevel, hw * 0.42, hd * 0.42);
  const sh = new THREE.Shape();
  sh.moveTo(-hw + b, -hd);
  sh.lineTo(hw - b, -hd);
  sh.lineTo(hw, -hd + b);
  sh.lineTo(hw, hd - b);
  sh.lineTo(hw - b, hd);
  sh.lineTo(-hw + b, hd);
  sh.lineTo(-hw, hd - b);
  sh.lineTo(-hw, -hd + b);
  sh.closePath();
  const bv = Math.min(b * 0.45, h * 0.22);
  const depth = Math.max(0.01, h - bv * 2);
  const g = new THREE.ExtrudeGeometry(sh, {
    depth,
    bevelEnabled: bv > 0.002,
    bevelThickness: bv,
    bevelSize: bv,
    bevelSegments: 1,
    curveSegments: 1,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(x, y - depth * 0.5, z);
  return paint(g, c, ...fx);
}

/** Tapered 4-sided strut from (x0,y0,z0) to (x1,y1,z1): legs, antennae, arms, conduits. */
export function limb(x0, y0, z0, x1, y1, z1, r, c, ...fx) {
  _d.set(x1 - x0, y1 - y0, z1 - z0);
  const L = _d.length();
  if (L < 1e-4) return paint(new THREE.BoxGeometry(r, r, r).translate(x0, y0, z0), c, ...fx);
  _d.divideScalar(L);
  const g = new THREE.CylinderGeometry(r * 0.72, r, L, 4, 1, true);
  g.applyQuaternion(_q.setFromUnitVectors(_up, _d));
  g.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  return paint(g, c, ...fx);
}

/** Articulated 2-segment insect leg (femur up to knee, tibia down to foot). */
export function jointLeg(x0, y0, z0, xk, yk, zk, x1, y1, z1, r, c, ...fx) {
  return [
    limb(x0, y0, z0, xk, yk, zk, r, c, ...fx),
    limb(xk, yk, zk, x1, y1, z1, r * 0.78, c, ...fx),
  ];
}

/** Six splayed articulated insect legs (3 per side), alternating scuttle sway. */
export function legs6(y, spanZ, reach, c, r = 0.016, kneeLift = 0.07) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      const z = (1 - i) * spanZ;
      const zOut = z + (i - 1) * -0.09;
      const sw = ((i + (s > 0 ? 1 : 0)) % 2 ? 1 : -1);
      const x0 = s * reach * 0.34;
      const xk = s * reach * 0.76;
      const x1 = s * reach;
      const yk = y + kneeLift;
      out.push(...jointLeg(x0, y, z, xk, yk, (z + zOut) * 0.5, x1, 0.014, zOut, r, c, sw));
    }
  }
  return out;
}

const DETAIL_COLOR_PRESERVE_GLSL = `#include <color_vertex>
        #if defined( USE_COLOR ) && defined( USE_INSTANCING_COLOR )
          float _cMax = max(color.r, max(color.g, color.b));
          float _cMin = min(color.r, min(color.g, color.b));
          float _cPreserve = smoothstep(0.18, 0.40, _cMax - _cMin);
          vColor.xyz = mix(vColor.xyz, color.xyz, _cPreserve);
        #endif`;

/** Patch a MeshStandardMaterial with scuttle / phase-jitter / emissive / blink / spin / hit-flash / detail-preservation. */
export function patchFx(mat) {
  mat.userData = mat.userData || {};
  mat.userData._hasFlashShader = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = FX.uT;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aFx;
        #ifdef USE_INSTANCING
          attribute float aFlash;
        #endif
        uniform float uT;
        varying float vGl;
        varying float vFlash;`,
      )
      .replace('#include <color_vertex>', DETAIL_COLOR_PRESERVE_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ip = instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 1.7;
          vFlash = aFlash;
        #else
          float ip = 0.0;
          vFlash = 0.0;
        #endif
        float absSw = abs(aFx.x);
        if (absSw > 1.8) {
          float jt = floor(uT * 14.0 + ip * 0.5);
          float jh = fract(sin(jt * 12.9898 + aFx.w * 7.13) * 43758.5453) * 2.0 - 1.0;
          float jamp = (absSw - 2.0) * 0.075 * sign(aFx.x);
          transformed.x += jh * jamp;
          transformed.z += (fract(sin(jt * 78.233) * 19341.3) * 2.0 - 1.0) * abs(jamp) * 0.45;
        } else if (absSw > 0.001) {
          transformed.z += aFx.x * sin(uT * 16.0 + ip) * 0.05;
          transformed.y += absSw * max(0.0, sin(uT * 16.0 + ip + 1.57)) * 0.016;
        }
        if (aFx.z > 0.001) {
          float ang = aFx.z * floor(uT * 2.0) * 0.5;
          float cs = cos(ang), sn = sin(ang);
          float py = transformed.y - ${CLOCK_Y.toFixed(3)};
          transformed.y = ${CLOCK_Y.toFixed(3)} + py * cs - transformed.x * sn;
          transformed.x = py * sn + transformed.x * cs;
        } else if (aFx.z < -0.001) {
          float ang = -aFx.z * uT + ip;
          float cs = cos(ang), sn = sin(ang);
          float rx = transformed.x * cs - transformed.z * sn;
          float rz = transformed.x * sn + transformed.z * cs;
          transformed.x = rx;
          transformed.z = rz;
        }
        vGl = aFx.y;
        if (aFx.y < 0.0) {
          if (aFx.w >= 10.0) {
            float flk = step(0.30, fract(sin(floor(uT * 12.0 + ip) * 43.17 + aFx.w) * 43758.5453));
            vGl = -aFx.y * (0.14 + 0.86 * flk);
          } else {
            vGl = -aFx.y * (0.20 + 0.80 * step(0.0, sin(uT * (2.0 + aFx.w * 0.37) + aFx.w * 6.28318 + ip)));
          }
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGl;\nvarying float vFlash;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * max(0.0, vGl);
        if (vFlash > 0.001) {
          totalEmissiveRadiance += vec3(0.95, 0.85, 0.75) * vFlash;
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'unitfx3';
  return mat;
}

/** Lightweight Lambert companion patch: per-instance hit flash (albedo pop + emissive) and detail color preservation. */
export function patchLiteFx(mat) {
  mat.userData = mat.userData || {};
  mat.userData._hasFlashShader = true;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aFx;
        #ifdef USE_INSTANCING
          attribute float aFlash;
        #endif
        varying float vGl;
        varying float vFlash;`,
      )
      .replace('#include <color_vertex>', DETAIL_COLOR_PRESERVE_GLSL)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGl = abs(aFx.y);
        #ifdef USE_INSTANCING
          vFlash = aFlash;
        #else
          vFlash = 0.0;
        #endif`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGl;\nvarying float vFlash;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vFlash > 0.001) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.96, 0.90), clamp(vFlash * 0.85, 0.0, 1.0));
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * max(0.0, vGl) * 0.85;
        if (vFlash > 0.001) {
          totalEmissiveRadiance += vec3(0.95, 0.85, 0.75) * vFlash;
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'unitfx-lite-v1';
  return mat;
}
