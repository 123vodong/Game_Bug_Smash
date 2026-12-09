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
import { parseObjectivesState } from '../../../shared/moba/rules.js';
import { S, terrainHeight } from './ground.js';
import { injectWorldFogOfWar } from './vision.js';

const WARN = 30000; // ms of countdown shown as radial fill arc (mirrors HUD 30s epic warning window)
const ENGAGE_PROX_PX = 440;
const _col = new THREE.Color();

function hasBuffTag(buffs, tag) {
  if (!buffs || typeof buffs !== 'string') return false;
  return buffs === tag || buffs.startsWith(tag + ',') || buffs.endsWith(',' + tag) || buffs.includes(',' + tag + ',');
}

function isStealthedChamp(ch) {
  return !!(ch && (ch.stealthed || hasBuffTag(ch.buffs, 'stealth')));
}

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
varying vec3 vWPos;
void main() {
  vUv = uv;
  vId = aId;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const PAD_FRAG = `
precision highp float;
uniform float uTime;
uniform vec4 uA;
uniform vec4 uB;
uniform float uUpperHerald;
uniform float uReducedMotion;
uniform sampler2D tVision;
uniform float uVisionOn;
uniform vec2 uFowWorld;
varying vec2 vUv;
varying float vId;
varying vec3 vWPos;
void main() {
  vec4 s = vId < 0.5 ? uA : uB;
  float r = length(vUv);
  if (r > 1.0) discard;

  vec3 upperBase = mix(vec3(1.0, 0.22, 0.30), vec3(1.0, 0.56, 0.10), uUpperHerald);
  vec3 upperHot  = mix(vec3(1.0, 0.62, 0.55), vec3(1.0, 0.88, 0.48), uUpperHerald);
  vec3 base = vId < 0.5 ? vec3(1.0, 0.78, 0.18) : upperBase;
  vec3 hot  = vId < 0.5 ? vec3(1.0, 0.94, 0.65) : upperHot;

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

  float pulse = uReducedMotion > 0.5 ? 0.86 : (0.80 + 0.20 * sin(uTime * max(0.5, s.z) * 0.5));
  float warnPulse = uReducedMotion > 0.5 ? 0.5 : (0.5 + 0.5 * sin(uTime * max(0.5, s.z) * 1.1));
  // Final-5s spawn surge triggers selective HDR bloom (> 1.06) cleanly
  float finalSurge = (1.0 - s.x) * smoothstep(0.82, 1.0, s.y);

  float a = 0.0;
  vec3 col = base;
  if (s.x > 0.5) {
    // Boss alive: calm crisp arena perimeter + pulsing focal rim + combat engagement surge
    float eng = clamp(s.w, 0.0, 1.0);
    float engPulse = uReducedMotion > 0.5 ? 0.5 : (0.5 + 0.5 * sin(uTime * mix(3.0, 8.2, eng)));
    float scanR = uReducedMotion > 0.5 ? 0.56 : fract(1.0 - uTime * 0.65);
    float scanRing = smoothstep(0.06, 0.0, abs(r - scanR)) * eng * 0.55;
    float chevVis = outerBand * (0.35 + 0.40 * chev) + outerRing * 0.85;
    float ticks = tickBand * tickMask * 0.55 * pulse;
    float floorTint = (1.0 - smoothstep(0.0, 0.82, r)) * (0.10 * pulse + 0.08 * eng);
    a = clamp(chevVis * 0.75 + ticks + innerRing + scanRing + floorTint, 0.0, 0.94);
    float engHdr = 1.0 + eng * (0.28 + 0.18 * engPulse);
    col = mix(base, hot, clamp(outerRing * 0.35 + scanRing * 0.75 + eng * 0.22, 0.0, 1.0)) * (0.95 + 0.22 * pulse * outerRing) * engHdr;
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

  // Fog of War dimming across epic pit floor pad
  vec2 fowUv = clamp(vWPos.xz / max(uFowWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
  float fowOn = clamp(uVisionOn, 0.0, 1.0);
  float fowVis = mix(1.0, clamp(texture2D(tVision, fowUv).r, 0.0, 1.0), fowOn);
  float fowClear = smoothstep(0.06, 0.92, fowVis);
  col *= mix(0.22, 1.0, fowClear);
  a *= mix(0.45, 1.0, fowClear);

  if (a < 0.005) discard;
  gl_FragColor = vec4(col * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const BEACON_VERT = `
attribute float aId;
varying float vId;
varying vec3 vNormalW;
varying vec3 vViewDir;
varying vec3 vWPos;
void main() {
  vId = aId;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-5));
  vViewDir = normalize(cameraPosition - wp.xyz + vec3(1e-5));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const BEACON_FRAG = `
precision highp float;
uniform float uTime;
uniform vec4 uA;
uniform vec4 uB;
uniform float uUpperHerald;
uniform float uReducedMotion;
uniform sampler2D tVision;
uniform float uVisionOn;
uniform vec2 uFowWorld;
varying float vId;
varying vec3 vNormalW;
varying vec3 vViewDir;
varying vec3 vWPos;
void main() {
  vec4 s = vId < 0.5 ? uA : uB;
  vec3 upperBase = mix(vec3(1.0, 0.22, 0.30), vec3(1.0, 0.56, 0.10), uUpperHerald);
  vec3 upperHot  = mix(vec3(1.0, 0.66, 0.58), vec3(1.0, 0.90, 0.52), uUpperHerald);
  vec3 base = vId < 0.5 ? vec3(1.0, 0.78, 0.18) : upperBase;
  vec3 hot  = vId < 0.5 ? vec3(1.0, 0.94, 0.65) : upperHot;

  float ndotv = clamp(abs(dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0);
  float rim = pow(max(0.0001, 1.0 - ndotv), 1.6);
  float eng = clamp(s.w, 0.0, 1.0) * step(0.5, s.x);
  float pulse = uReducedMotion > 0.5 ? 0.5 : (0.5 + 0.5 * sin(uTime * mix(2.4, 7.6, eng)));

  // Idle stays strictly below 0.85 (zero idle bloom); engaged pulses into controlled 1.15..1.42 HDR
  float idleEmit = mix(0.32, 0.72, step(0.5, s.x)) * (0.88 + 0.12 * pulse);
  float engEmit = mix(1.15, 1.42, pulse);
  float intensity = mix(idleEmit, engEmit, smoothstep(0.08, 0.85, eng));
  vec3 col = mix(base, hot, rim * 0.55 + eng * 0.25) * intensity;

  // Fog of War dimming across epic pit beacons
  vec2 fowUv = clamp(vWPos.xz / max(uFowWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
  float fowOn = clamp(uVisionOn, 0.0, 1.0);
  float fowVis = mix(1.0, clamp(texture2D(tVision, fowUv).r, 0.0, 1.0), fowOn);
  float fowClear = smoothstep(0.06, 0.92, fowVis);
  col *= mix(0.20, 1.0, fowClear);

  gl_FragColor = vec4(col, 0.92);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function buildBeaconGeo(gx, gz, gBack, dx, dz, dBack) {
  const bParts = [];
  const addEmitter = (x, y, z, pitId) => {
    const g = new THREE.OctahedronGeometry(0.14, 0);
    g.scale(0.92, 1.32, 0.92);
    g.translate(x, y, z);
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (nonIdx !== g) g.dispose();
    nonIdx.deleteAttribute('uv');
    const n = nonIdx.attributes.position.count;
    const ids = new Float32Array(n);
    ids.fill(pitId);
    nonIdx.setAttribute('aId', new THREE.BufferAttribute(ids, 1));
    bParts.push(nonIdx);
  };
  for (const side of [-1, 1]) {
    const ga = gBack + side * 0.94;
    addEmitter(gx + Math.sin(ga) * 2.44, 1.72, gz + Math.cos(ga) * 2.44, 0);
    const da = dBack + side * 0.94;
    addEmitter(dx + Math.sin(da) * 2.44, 1.72, dz + Math.cos(da) * 2.44, 1);
  }
  // Golden shrine crown emitter & Deadline alarm cap emitter
  const gFaceIn = gBack + Math.PI;
  const gsx = gx + Math.sin(gBack) * 2.40 - Math.sin(gFaceIn) * 0.36;
  const gsz = gz + Math.cos(gBack) * 2.40 - Math.cos(gFaceIn) * 0.36;
  addEmitter(gsx, 1.18, gsz, 0);
  addEmitter(dx + Math.sin(dBack) * 2.42, 1.60, dz + Math.cos(dBack) * 2.42, 1);

  const merged = mergeGeometries(bParts);
  for (let i = 0; i < bParts.length; i++) bParts[i].dispose();
  merged.computeVertexNormals();
  return merged;
}

export function makeEpics(world, visionUniforms = null, vision = null) {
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
  injectWorldFogOfWar(decorStdMat, visionUniforms);
  injectWorldFogOfWar(decorLiteMat, visionUniforms);
  const decor = new THREE.Mesh(mergedGeo, decorStdMat);
  decor.name = 'epic-decor';
  decor.castShadow = true;
  decor.receiveShadow = true;
  decor.frustumCulled = false;
  decor.matrixAutoUpdate = false;
  decor.updateMatrix();
  decor.userData._altMaterials = [decorStdMat, decorLiteMat];

  const fallbackFowTex = visionUniforms ? null : (() => {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  })();
  const W = ((world && world.w) || 6000) * S;
  const H = ((world && world.h) || 6000) * S;
  const uni = {
    uTime: { value: 0 },
    uA: { value: new THREE.Vector4(1, 1, 3, 0) }, // x: alive (0|1), y: progress (0..1), z: pulse speed, w: engagement (0..1)
    uB: { value: new THREE.Vector4(1, 1, 3, 0) },
    uUpperHerald: { value: 0.0 },
    uReducedMotion: { value: 0.0 },
    tVision: visionUniforms ? visionUniforms.tVision : { value: fallbackFowTex },
    uVisionOn: visionUniforms ? visionUniforms.uVisionOn : { value: 0.0 },
    uFowWorld: (visionUniforms && visionUniforms.uWorld) ? visionUniforms.uWorld : { value: new THREE.Vector2(W, H) },
  };

  // Terrain-conforming 6x6 grid per pit sitting flush at terrainHeight(x, z) + 0.035 on the recessed -0.32 pit floor
  const pos = [];
  const uvs = [];
  const ids = [];
  const quads = [[gx, gz, 0], [dx, dz, 1]];
  const SUB = 6;
  const pushV = (qx, qz, u, v, qid) => {
    const vx = qx + u * R;
    const vz = qz + v * R;
    const vy = terrainHeight(vx, vz, world) + 0.035;
    pos.push(vx, vy, vz);
    uvs.push(u, v);
    ids.push(qid);
  };
  for (let q = 0; q < quads.length; q++) {
    const [qx, qz, qid] = quads[q];
    for (let iy = 0; iy < SUB; iy++) {
      const v0 = -1 + (2 * iy) / SUB;
      const v1 = -1 + (2 * (iy + 1)) / SUB;
      for (let ix = 0; ix < SUB; ix++) {
        const u0 = -1 + (2 * ix) / SUB;
        const u1 = -1 + (2 * (ix + 1)) / SUB;
        pushV(qx, qz, u0, v0, qid);
        pushV(qx, qz, u1, v0, qid);
        pushV(qx, qz, u1, v1, qid);
        pushV(qx, qz, u0, v0, qid);
        pushV(qx, qz, u1, v1, qid);
        pushV(qx, qz, u0, v1, qid);
      }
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
    toneMapped: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.name = 'epic-pad';
  pad.castShadow = false;
  pad.receiveShadow = false;
  pad.renderOrder = 6;
  pad.frustumCulled = false;
  pad.matrixAutoUpdate = false;
  pad.updateMatrix();

  const beaconGeo = buildBeaconGeo(gx, gz, gBack, dx, dz, dBack);
  const beaconMat = new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: BEACON_VERT,
    fragmentShader: BEACON_FRAG,
    transparent: true,
    depthWrite: true,
    toneMapped: true,
  });
  const beacons = new THREE.Mesh(beaconGeo, beaconMat);
  beacons.name = 'epic-beacons';
  beacons.castShadow = false;
  beacons.receiveShadow = false;
  beacons.renderOrder = 7;
  beacons.frustumCulled = false;
  beacons.matrixAutoUpdate = false;
  beacons.updateMatrix();

  const group = new THREE.Group();
  group.name = 'epics';
  group.add(decor, pad, beacons);

  let curHasShadow = true;
  const setLite = (lt) => {
    const isLite = !!lt;
    const sh = !isLite && curHasShadow;
    decor.material = isLite ? decorLiteMat : decorStdMat;
    decor.castShadow = sh;
    decor.receiveShadow = sh;
    beacons.visible = !isLite;
  };
  const setQuality = (s) => {
    const isLite = !!(s && s.lite);
    curHasShadow = !isLite && (!s || s.shadow !== 'off');
    setLite(isLite);
  };
  group.userData.setLite = setLite;
  group.userData.setQuality = setQuality;

  const setTimer = (v, at, now, eng) => {
    if (at > now) {
      const rem = at - now;
      const pr = Math.max(0, Math.min(1, 1 - rem / WARN));
      v.set(0, pr, rem < WARN ? 5 + 9 * pr : 2.5, eng);
    } else {
      v.set(1, 1, 3, eng);
    }
  };

  let engGolden = 0;
  let engUpper = 0;
  let upperIsHerald = false;
  let lastT = 0;
  const engOut = { golden: 0, upper: 0, upperKind: 'deadline' };

  // Hoisted iteration state & callbacks (zero per-frame closure allocations)
  const PROX_SQ = ENGAGE_PROX_PX * ENGAGE_PROX_PX;
  let _goldenAlive = false;
  let _upperAlive = false;
  let _wantGold = 0;
  let _wantUpper = 0;
  let _goldVisible = true;
  let _upperVisible = true;
  let _myTeam = null;

  const onUnit = (u) => {
    if (!u || u.alive === false || (u.hp != null && u.hp <= 0)) return;
    if (u.kind === 'golden') {
      _goldenAlive = true;
      if (_goldVisible && u.maxHp > 0 && u.hp < u.maxHp * 0.995) _wantGold = 1.0;
    } else if (u.kind === 'herald' || u.kind === 'deadline') {
      _upperAlive = true;
      if (u.kind === 'herald') { upperIsHerald = true; uni.uUpperHerald.value = 1.0; }
      if (_upperVisible && u.maxHp > 0 && u.hp < u.maxHp * 0.995) _wantUpper = 1.0;
    }
  };

  const onChamp = (ch) => {
    if (!ch || ch.dead) return;
    const isEnemy = _myTeam && ch.team !== _myTeam;
    if (isEnemy && isStealthedChamp(ch)) return;
    if (_goldVisible && _goldenAlive && _wantGold < 0.55) {
      const dgx = ch.x - g.x;
      const dgy = ch.y - g.y;
      if (dgx * dgx + dgy * dgy <= PROX_SQ) _wantGold = 0.55;
    }
    if (_upperVisible && _upperAlive && _wantUpper < 0.55) {
      const ddx = ch.x - d.x;
      const ddy = ch.y - d.y;
      if (ddx * ddx + ddy * ddy <= PROX_SQ) _wantUpper = 0.55;
    }
  };

  return {
    group,
    setLite,
    setQuality,
    getEngagement() {
      engOut.golden = engGolden;
      engOut.upper = engUpper;
      engOut.upperKind = upperIsHerald ? 'herald' : 'deadline';
      return engOut;
    },
    update(ctx, dtArg, reducedMotionArg, localIdArg) {
      const st = ctx && ctx.state;
      if (!st) return;
      const t = ctx.t || 0;
      const dt = Number.isFinite(dtArg) ? Math.max(0, Math.min(0.25, dtArg)) : Math.max(0, Math.min(0.25, t - lastT));
      lastT = t;
      uni.uTime.value = t;
      uni.uReducedMotion.value = reducedMotionArg ? 1.0 : 0.0;
      const now = ctx.srvNow || 0;

      // Sync CI Runner (herald) vs THE DEADLINE upper pit state
      const obj = parseObjectivesState(st);
      const heraldActiveOrPending = !!(obj && !obj.heraldDone && (obj.heraldUp || obj.heraldAt > now));
      upperIsHerald = heraldActiveOrPending;
      uni.uUpperHerald.value = heraldActiveOrPending ? 1.0 : 0.0;

      // Gate pit combat engagement ring & HDR beacon pulsing on pit visibility (zero global fog info leak)
      const fowActive = !!(vision && vision.isEnabled && vision.isEnabled());
      _goldVisible = !fowActive || vision.isVisible(g.x, g.y, 0.25);
      _upperVisible = !fowActive || vision.isVisible(d.x, d.y, 0.25);

      const lid = localIdArg !== undefined ? localIdArg : (ctx && ctx.localId) || null;
      const me = (lid && st.champions && st.champions.get) ? st.champions.get(lid) : null;
      _myTeam = (me && (me.team === 'blue' || me.team === 'red')) ? me.team : null;

      // Live combat engagement weight (0 = idle, 0.55 = pre-pull standoff <= 440px, 1.0 = damaged/fighting)
      _goldenAlive = false;
      _upperAlive = false;
      _wantGold = 0;
      _wantUpper = 0;
      if (st.units && st.units.forEach) st.units.forEach(onUnit);
      if (((_goldVisible && _goldenAlive && _wantGold < 1.0) || (_upperVisible && _upperAlive && _wantUpper < 1.0))
        && st.champions && st.champions.forEach) {
        st.champions.forEach(onChamp);
      }

      if (dt > 0) {
        const kG = 1 - Math.exp(-dt * (_wantGold > engGolden ? 3.2 : 1.3));
        const kU = 1 - Math.exp(-dt * (_wantUpper > engUpper ? 3.2 : 1.3));
        engGolden += (_wantGold - engGolden) * kG;
        engUpper += (_wantUpper - engUpper) * kU;
        if (engGolden < 0.002 && _wantGold === 0) engGolden = 0;
        if (engUpper < 0.002 && _wantUpper === 0) engUpper = 0;
      }

      setTimer(uni.uA.value, st.epicGoldenAt || 0, now, engGolden);
      if (heraldActiveOrPending) {
        setTimer(uni.uB.value, obj.heraldUp ? 0 : (obj.heraldAt || 0), now, engUpper);
      } else {
        setTimer(uni.uB.value, st.epicDeadlineAt || 0, now, engUpper);
      }
    },
  };
}
