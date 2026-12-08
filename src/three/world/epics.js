// world/epics.js - Upgraded 5v5 Epic Boss Arenas (Golden Bug & THE DEADLINE pits).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// 2 draw calls total:
//   1. epic-decor: merged PBR beveled hazard-chevron rim platforms, flanking data-monolith pylons, and back-rim shrines.
//   2. epic-pad  : NaN-safe ShaderMaterial floor reticle with segmented radial ticks and 30s countdown spawn ring.
// Zero per-frame heap allocations; uniform-only updates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EPIC_SPOTS } from '../../../shared/moba/map.js';
import { S } from './ground.js';

const WARN = 30000; // ms of countdown shown as radial fill arc (mirrors HUD 30s epic warning window)
const _col = new THREE.Color();

function paintPart(g, hex) {
  _col.set(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = _col.r;
    a[i * 3 + 1] = _col.g;
    a[i * 3 + 2] = _col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

function bakeDecorAO(g) {
  const pos = g.attributes.position;
  const col = g.attributes.color;
  if (!pos || !col) return g;
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / 1.15));
    const ny = nrm ? nrm.getY(i) : 0;
    const hAo = 0.60 + 0.40 * Math.sqrt(t);
    const nAo = 0.86 + 0.16 * Math.max(-1, Math.min(1, ny));
    const k = Math.max(0.48, Math.min(1.06, hAo * nAo));
    col.setXYZ(i, Math.min(1, col.getX(i) * k), Math.min(1, col.getY(i) * k), Math.min(1, col.getZ(i) * k));
  }
  col.needsUpdate = true;
  return g;
}

function pBox(w, h, d, x, y, z, hex, ry = 0, rz = 0, rx = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return paintPart(g, hex);
}

function pCyl(rt, rb, h, x, y, z, hex, seg = 8, ry = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return paintPart(g, hex);
}

function pBall(r, x, y, z, hex, sx = 1, sy = 1, sz = 1, ry = 0) {
  const g = new THREE.IcosahedronGeometry(r, 0).scale(sx, sy, sz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return paintPart(g, hex);
}

/** Build a beveled horseshoe hazard-chevron rim platform + flanking data-monolith pylons around an epic pit. */
function buildPitFrame(parts, cx, cz, backAngle, theme) {
  const rimR = 2.26;
  // 11 beveled rim segments spanning +-125 deg around the back rim (leaving river entrance wide open)
  const segCount = 11;
  const arcHalf = Math.PI * 0.69;
  for (let i = 0; i < segCount; i++) {
    const f = segCount > 1 ? i / (segCount - 1) : 0.5;
    const a = backAngle + (f - 0.5) * 2 * arcHalf;
    const x = cx + Math.sin(a) * rimR;
    const z = cz + Math.cos(a) * rimR;
    // Lower beveled base curb
    parts.push(pBox(0.92, 0.08, 0.34, x, 0.04, z, theme.curbBase, a));
    // Upper recessed hazard-chevron plate (alternating accent & dark steel)
    parts.push(pBox(0.80, 0.055, 0.22, x, 0.10, z, i % 2 === 0 ? theme.chevronA : theme.chevronB, a));
  }

  // Two flanking beveled data-monolith pylons framing the pit at +-54 deg
  for (const side of [-1, 1]) {
    const a = backAngle + side * 0.94;
    const px = cx + Math.sin(a) * 2.44;
    const pz = cz + Math.cos(a) * 2.44;
    const faceIn = a + Math.PI;
    // Stepped octagonal pylon plinth
    parts.push(pCyl(0.36, 0.44, 0.16, px, 0.08, pz, theme.curbBase, 8, Math.PI / 8));
    // Tapered monolithic server-column shaft
    parts.push(pCyl(0.20, 0.28, 1.24, px, 0.76, pz, theme.pylonBody, 6, faceIn));
    // Vertical metallic cooling ribs on left/right faces
    const nx = Math.cos(faceIn) * 0.24;
    const nz = -Math.sin(faceIn) * 0.24;
    parts.push(pBox(0.06, 0.94, 0.14, px + nx, 0.76, pz + nz, theme.trim, faceIn));
    parts.push(pBox(0.06, 0.94, 0.14, px - nx, 0.76, pz - nz, theme.trim, faceIn));
    // Front data-status strip facing pit center
    const fx = Math.sin(faceIn) * 0.22;
    const fz = Math.cos(faceIn) * 0.22;
    parts.push(pBox(0.10, 0.72, 0.05, px + fx, 0.78, pz + fz, theme.accent, faceIn));
    // Crown collar + angled emitter cap
    parts.push(pCyl(0.26, 0.22, 0.12, px, 1.42, pz, theme.trim, 6, faceIn));
    parts.push(pCyl(0.10, 0.16, 0.16, px, 1.56, pz, theme.accent, 6, faceIn));
  }
}

/** Build Golden Bug pit showcase shrine on the back rim (zero overlap with center boss hitbox). */
function buildGoldenShrine(parts, cx, cz, backAngle) {
  const sx = cx + Math.sin(backAngle) * 2.40;
  const sz = cz + Math.cos(backAngle) * 2.40;
  const faceIn = backAngle + Math.PI;
  // Stepped obsidian-and-gold showcase plinth
  parts.push(pCyl(0.62, 0.72, 0.14, sx, 0.07, sz, 0x262934, 8, Math.PI / 8));
  parts.push(pCyl(0.46, 0.54, 0.16, sx, 0.22, sz, 0x5c4614, 8, Math.PI / 8));
  parts.push(pCyl(0.40, 0.42, 0.05, sx, 0.325, sz, 0xe8b92c, 8, Math.PI / 8));
  // Miniature royal-gold scarab relief sculpture facing river
  parts.push(pBall(0.21, sx, 0.48, sz, 0xffcc33, 1.0, 0.65, 1.32, faceIn));
  parts.push(pBall(0.11, sx + Math.sin(faceIn) * 0.26, 0.47, sz + Math.cos(faceIn) * 0.26, 0xdead1c, 1, 0.85, 1, faceIn));
  // Backing cyber-arch frame behind the scarab plinth
  const bx = sx - Math.sin(faceIn) * 0.36;
  const bz = sz - Math.cos(faceIn) * 0.36;
  parts.push(pBox(0.92, 0.86, 0.16, bx, 0.56, bz, 0x232733, faceIn));
  parts.push(pBox(0.98, 0.10, 0.20, bx, 1.02, bz, 0xd9a826, faceIn));
}

/** Build THE DEADLINE pit crimson-steel calendar monolith shrine on the back rim. */
function buildDeadlineShrine(parts, cx, cz, backAngle) {
  const sx = cx + Math.sin(backAngle) * 2.42;
  const sz = cz + Math.cos(backAngle) * 2.42;
  const faceIn = backAngle + Math.PI;
  // Stepped obsidian-crimson monolith base + hazard bumper rails
  parts.push(pCyl(0.68, 0.78, 0.14, sx, 0.07, sz, 0x24171f, 8, Math.PI / 8));
  parts.push(pBox(1.10, 0.14, 0.54, sx, 0.21, sz, 0x34242d, faceIn));
  // Calendar monolith slab with crimson top header
  parts.push(pBox(0.96, 0.92, 0.24, sx, 0.74, sz, 0x1e212b, faceIn));
  parts.push(pBox(1.02, 0.22, 0.28, sx, 1.24, sz, 0xd12332, faceIn));
  // Recessed ivory clock dial & hands facing pit center
  const fx = sx + Math.sin(faceIn) * 0.135;
  const fz = sz + Math.cos(faceIn) * 0.135;
  parts.push(pBox(0.62, 0.56, 0.04, fx, 0.74, fz, 0xe8ebf2, faceIn));
  parts.push(pBox(0.045, 0.22, 0.05, fx, 0.82, fz, 0x161820, faceIn));
  parts.push(pBox(0.18, 0.045, 0.05, fx + Math.cos(faceIn) * 0.07, 0.74, fz - Math.sin(faceIn) * 0.07, 0xd12332, faceIn));
  // Rooftop alarm-beacon cap & flanking hazard bumper bollards
  parts.push(pCyl(0.12, 0.16, 0.16, sx, 1.43, sz, 0xff3b48, 8));
  const lx = Math.cos(faceIn) * 0.62;
  const lz = -Math.sin(faceIn) * 0.62;
  parts.push(pCyl(0.07, 0.08, 0.42, sx + lx, 0.28, sz + lz, 0xffb824, 6));
  parts.push(pCyl(0.07, 0.08, 0.42, sx - lx, 0.28, sz - lz, 0xffb824, 6));
}

const PAD_VERT = `
attribute float aId;
varying vec2 vUv;
varying float vId;
void main() {
  vUv = uv;
  vId = aId;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const PAD_FRAG = `
precision highp float;
uniform float uTime;
uniform vec4 uA;
uniform vec4 uB;
varying vec2 vUv;
varying float vId;
void main() {
  vec4 s = vId < 0.5 ? uA : uB;
  float r = length(vUv);
  if (r > 1.0) discard;

  vec3 base = vId < 0.5 ? vec3(1.0, 0.78, 0.18) : vec3(1.0, 0.22, 0.30);
  vec3 hot  = vId < 0.5 ? vec3(1.0, 0.94, 0.65) : vec3(1.0, 0.62, 0.55);

  // Normalized angle [0..1) starting from top (-Z) clockwise
  float ang = fract(atan(vUv.x, -vUv.y) / 6.2831853 + 1.0);

  // Outer hazard-chevron perimeter band (r = 0.85..0.96)
  float outerBand = smoothstep(0.84, 0.86, r) * (1.0 - smoothstep(0.95, 0.98, r));
  float chev = step(0.45, fract(ang * 24.0 + r * 2.2));
  float outerRing = smoothstep(0.95, 0.97, r) * (1.0 - smoothstep(0.985, 1.0, r));

  // 24 crisp segmented radial countdown ticks (r = 0.72..0.81)
  float tickBand = smoothstep(0.71, 0.73, r) * (1.0 - smoothstep(0.80, 0.82, r));
  float tickMask = step(0.32, fract(ang * 24.0));

  // Inner tactical reticle ring (r = 0.36..0.39)
  float innerRing = smoothstep(0.355, 0.37, r) * (1.0 - smoothstep(0.385, 0.40, r)) * 0.42;

  float pulse = 0.80 + 0.20 * sin(uTime * max(0.5, s.z) * 0.5);
  float warnPulse = 0.5 + 0.5 * sin(uTime * max(0.5, s.z) * 1.1);
  // Final-5s spawn surge triggers selective HDR bloom (> 1.06) cleanly
  float finalSurge = (1.0 - s.x) * smoothstep(0.82, 1.0, s.y);

  float a = 0.0;
  vec3 col = base;
  if (s.x > 0.5) {
    // Boss alive: calm crisp arena perimeter + pulsing focal rim
    float chevVis = outerBand * (0.35 + 0.40 * chev) + outerRing * 0.85;
    float ticks = tickBand * tickMask * 0.55 * pulse;
    float floorTint = (1.0 - smoothstep(0.0, 0.82, r)) * 0.10 * pulse;
    a = clamp(chevVis * 0.75 + ticks + innerRing + floorTint, 0.0, 0.92);
    col = mix(base, hot, outerRing * 0.35) * (0.95 + 0.22 * pulse * outerRing);
  } else {
    // Boss respawning: segmented 30s radial countdown fill arc + leading-edge cursor
    float filled = step(ang, s.y);
    float headDist = abs(ang - s.y);
    float cursor = smoothstep(0.032, 0.004, min(headDist, 1.0 - headDist)) * step(0.01, s.y);
    float ringArc = outerBand * (0.18 + 0.78 * filled * (0.72 + 0.28 * chev)) + outerRing * (0.25 + 0.70 * filled);
    float ticks = tickBand * tickMask * (0.14 + 0.68 * filled);
    float cursorGlow = (outerBand + tickBand) * cursor * 0.95;
    float floorTint = (1.0 - smoothstep(0.0, 0.82, r)) * (0.04 + 0.08 * s.y * warnPulse);
    a = clamp(ringArc * 0.82 + ticks * 0.65 + innerRing * 0.55 + cursorGlow + floorTint, 0.0, 0.96);
    float hdrBoost = 1.0 + finalSurge * (0.35 + 0.22 * warnPulse) + cursor * 0.30;
    col = mix(base, hot, finalSurge * 0.45 * warnPulse + cursor * 0.55) * hdrBoost;
  }
  if (a < 0.005) discard;
  gl_FragColor = vec4(col * a, a);
}`;

export function makeEpics(world) {
  if (world && world.id && world.id !== '5v5') return null;

  const g = EPIC_SPOTS.golden;
  const d = EPIC_SPOTS.deadline;
  const R = 2.15;
  const gx = g.x * S;
  const gz = g.y * S;
  const dx = d.x * S;
  const dz = d.y * S;

  // Back-rim angle points directly away from map/river center (30, 30) so both arenas open cleanly to the river
  const gBack = Math.atan2(30 - gx, 30 - gz) + Math.PI;
  const dBack = Math.atan2(30 - dx, 30 - dz) + Math.PI;

  const parts = [];
  buildPitFrame(parts, gx, gz, gBack, {
    curbBase: 0x262a36,
    chevronA: 0xd9a826,
    chevronB: 0x1d212b,
    pylonBody: 0x2e3342,
    trim: 0x9aa4b8,
    accent: 0xffca33,
  });
  buildGoldenShrine(parts, gx, gz, gBack);

  buildPitFrame(parts, dx, dz, dBack, {
    curbBase: 0x281c24,
    chevronA: 0xd12636,
    chevronB: 0xe6a822,
    pylonBody: 0x2b222a,
    trim: 0x7b6a75,
    accent: 0xff3646,
  });
  buildDeadlineShrine(parts, dx, dz, dBack);

  const mergedGeo = bakeDecorAO(mergeGeometries(parts.map((p) => {
    const x = p.index ? p.toNonIndexed() : p;
    x.deleteAttribute('uv');
    return x;
  })));
  for (let i = 0; i < parts.length; i++) parts[i].dispose();

  const decorStdMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.46,
    metalness: 0.40,
  });
  const decorLiteMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const decor = new THREE.Mesh(mergedGeo, decorStdMat);
  decor.name = 'epic-decor';
  decor.castShadow = true;
  decor.receiveShadow = true;
  decor.frustumCulled = false;
  decor.matrixAutoUpdate = false;
  decor.updateMatrix();
  decor.userData._altMat = decorLiteMat;

  const uni = {
    uTime: { value: 0 },
    uA: { value: new THREE.Vector4(1, 1, 3, 0) }, // x: alive (0|1), y: progress (0..1), z: pulse speed, w: reserved
    uB: { value: new THREE.Vector4(1, 1, 3, 0) },
  };

  const pos = [];
  const uvs = [];
  const ids = [];
  const quads = [[gx, gz, 0], [dx, dz, 1]];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  for (let q = 0; q < quads.length; q++) {
    const [qx, qz, qid] = quads[q];
    for (let c = 0; c < corners.length; c++) {
      const [ca, cb] = corners[c];
      pos.push(qx + ca * R, 0.036, qz + cb * R);
      uvs.push(ca, cb);
      ids.push(qid);
    }
  }

  const padGeo = new THREE.BufferGeometry();
  padGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  padGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  padGeo.setAttribute('aId', new THREE.Float32BufferAttribute(ids, 1));

  const padMat = new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: PAD_VERT,
    fragmentShader: PAD_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.name = 'epic-pad';
  pad.castShadow = false;
  pad.receiveShadow = false;
  pad.renderOrder = 6;
  pad.frustumCulled = false;
  pad.matrixAutoUpdate = false;
  pad.updateMatrix();

  const group = new THREE.Group();
  group.name = 'epics';
  group.add(decor, pad);

  let curHasShadow = true;
  const setLite = (lt) => {
    const isLite = !!lt;
    const sh = !isLite && curHasShadow;
    decor.material = isLite ? decorLiteMat : decorStdMat;
    decor.userData._altMat = isLite ? decorStdMat : decorLiteMat;
    decor.castShadow = sh;
    decor.receiveShadow = sh;
  };
  const setQuality = (s) => {
    const isLite = !!(s && s.lite);
    curHasShadow = !isLite && (!s || s.shadow !== 'off');
    setLite(isLite);
  };
  group.userData.setLite = setLite;
  group.userData.setQuality = setQuality;

  const setTimer = (v, at, now) => {
    if (at > now) {
      const rem = at - now;
      const pr = Math.max(0, Math.min(1, 1 - rem / WARN));
      v.set(0, pr, rem < WARN ? 5 + 9 * pr : 2.5, 0);
    } else {
      v.set(1, 1, 3, 0);
    }
  };

  return {
    group,
    setLite,
    setQuality,
    update(ctx) {
      const st = ctx.state;
      if (!st) return;
      uni.uTime.value = ctx.t || 0;
      const now = ctx.srvNow || 0;
      setTimer(uni.uA.value, st.epicGoldenAt || 0, now);
      setTimer(uni.uB.value, st.epicDeadlineAt || 0, now);
    },
  };
}
