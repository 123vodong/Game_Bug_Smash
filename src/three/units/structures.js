// units/structures.js - Server-rack towers, Production Core Nexus, progressive damage states, rubble, and VFX-root overlays.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// Drawn through zero-allocation InstancedMesh batches (geometry in bugs.js, LED/glow animation in geo.js patchFx).
// Pooled overlays (range rings, targeting laser beams, invulnerable hex-firewall domes) mount in vfxRootGroup.
import * as THREE from 'three';
import {
  TOWER, INHIBITOR, CORE, TURRET_PLATES, TURRET_PLATE_END_MS, turretPlatesRemaining, parseInhibitorRespawns,
} from '../../../shared/moba/rules.js';
import { S } from '../world/ground.js';
import { isColorblindMode, getTeamPalette } from './geo.js';

const _c = new THREE.Color();
const _bodyCol = new THREE.Color();
const _charCol = new THREE.Color(0x3a404e);
const _plateGoldCol = new THREE.Color(0xffcf40);
const _plateGlowCol = new THREE.Color(0xffe066);
const _hotRampCol = new THREE.Color(0xfff0c8);
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _plateHpOpts = { plates: 0, maxHp: 0 };
const _bCol = new THREE.Color();
const _bMat4 = new THREE.Matrix4();
const _bPos = new THREE.Vector3();
const _bQuat = new THREE.Quaternion();
const _bScale = new THREE.Vector3();
const _bEuler = new THREE.Euler();
const _tgtXY = { x: 0, y: 0 };

const MAX_BEACONS = 32;
const RANGE_WARN_PAD = 320;
const OVERLAY_CULL_DIST = 26;
const OVERLAY_CULL_DIST_SQ = OVERLAY_CULL_DIST * OVERLAY_CULL_DIST;
const STRUCT_CULL_DIST = 30;
const STRUCT_CULL_DIST_SQ = STRUCT_CULL_DIST * STRUCT_CULL_DIST;
const PLATE_FLASH_DUR = 0.48;
const TOWER_HEAD_Y = 3.22;
const CORE_SCALE = 1.42;
const RECOIL_DUR = 0.22;
const SHOT_FLASH_DUR = 0.18;
const COLLAPSE_DUR = 0.45;
const scenePools = new WeakMap();
const plateFlashes = new Map();
const pendingPlateFlashes = [];
const structKinetics = new Map();
let _structuresLite = false;

export function setStructuresLite(isLite) {
  _structuresLite = !!isLite;
}

function getOrCreateKinetic(id, defaultYaw = 0) {
  let k = structKinetics.get(id);
  if (!k) {
    k = {
      yaw: defaultYaw,
      pitch: 0.08,
      ringAngle: 0,
      recoilT: 0,
      shotFlashT: 0,
      rampId: '',
      rampHits: 0,
      wasAlive: undefined,
      collapseT: 0,
      collapseDir: 0,
    };
    structKinetics.set(id, k);
  }
  return k;
}

/**
 * Trigger turret shot recoil, dish HDR flash, and consecutive champion-hit ramp escalation.
 */
export function triggerStructureShot(structId, targetId = '', isChampTarget = false) {
  if (!structId) return;
  const k = getOrCreateKinetic(structId, 0);
  k.recoilT = RECOIL_DUR;
  k.shotFlashT = SHOT_FLASH_DUR;
  if (isChampTarget && targetId) {
    if (k.rampId === targetId) {
      k.rampHits = Math.min(4, k.rampHits + 1);
    } else {
      k.rampId = targetId;
      k.rampHits = 1;
    }
  } else {
    k.rampId = '';
    k.rampHits = 0;
  }
}

/**
 * Pre-allocate pooled structure overlay meshes (range ring, aggro beam, firewall dome, status beacon)
 * at init so Renderer.warmupShaders() compiles them during boot with zero mid-combat stall.
 */
export function initStructures(overlayRoot, isLite = false) {
  if (!overlayRoot) return;
  getOverlayPool(overlayRoot, isLite);
}

/**
 * Trigger a brief gold/amber armor-flash on a structure chassis (used on Firewall Plate break).
 * Accepts either a structure id string or a sim-space coordinate object { x, y }.
 */
export function flashStructurePlate(idOrPos, durSec = PLATE_FLASH_DUR) {
  const dur = Math.max(0.15, Number.isFinite(durSec) ? durSec : PLATE_FLASH_DUR);
  if (typeof idOrPos === 'string' && idOrPos) {
    plateFlashes.set(idOrPos, Math.max(plateFlashes.get(idOrPos) || 0, dur));
    return;
  }
  if (idOrPos && Number.isFinite(idOrPos.x) && Number.isFinite(idOrPos.y)) {
    if (pendingPlateFlashes.length >= 8) pendingPlateFlashes.shift();
    pendingPlateFlashes.push({ x: idOrPos.x, y: idOrPos.y, dur });
  }
}

const RING_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const RING_FRAG = `
precision highp float;
uniform vec3 uColor;
uniform float uAlpha;
uniform float uTime;
uniform float uDanger;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float ang = atan(vUv.y, vUv.x);
  // Crisp outer perimeter ring + subtle inner warning hairline
  float outer = smoothstep(0.955, 0.972, r) * (1.0 - smoothstep(0.988, 1.0, r));
  float inner = smoothstep(0.915, 0.924, r) * (1.0 - smoothstep(0.930, 0.940, r)) * 0.45;
  // 36 radial tactical ticks around the perimeter
  float tick = step(0.62, fract((ang / 6.2831853 + 0.5) * 36.0));
  float tickBand = smoothstep(0.932, 0.940, r) * (1.0 - smoothstep(0.956, 0.964, r)) * tick * 0.55;
  // Subtle rotating radar sweep when local champion is targeted
  float sweep = pow(max(0.0001, 0.5 + 0.5 * sin(ang - uTime * 4.5)), 4.0) * uDanger * 0.22;
  float wash = smoothstep(0.60, 0.96, r) * (0.05 + 0.10 * uDanger) + sweep * smoothstep(0.35, 0.95, r);
  float a = clamp((outer + inner + tickBand + wash) * uAlpha, 0.0, 0.95);
  if (a < 0.005) discard;
  vec3 col = uColor * (1.0 + outer * 0.25 * uDanger);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const BEAM_VERT = `
varying vec2 vUv;
varying vec3 vNorm;
varying vec3 vView;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNorm = normalize(normalMatrix * normal + vec3(1e-5));
  vView = normalize(-mv.xyz + vec3(1e-5));
  gl_Position = projectionMatrix * mv;
}`;

const BEAM_FRAG = `
precision highp float;
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;
uniform float uSpeed;
varying vec2 vUv;
varying vec3 vNorm;
varying vec3 vView;
void main() {
  // Seamless view-normal Fresnel profile across cylinder + marching energy dashes from emitter (vUv.y=0) to target (vUv.y=1)
  float ndv = abs(dot(normalize(vNorm + vec3(1e-5)), normalize(vView + vec3(1e-5))));
  float radial = pow(max(0.0001, ndv), 1.8);
  float core = pow(max(0.0001, ndv), 3.0);
  float sheath = radial * 0.42;
  float dash = 0.55 + 0.45 * sin(vUv.y * 28.0 - uTime * uSpeed);
  float endFade = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
  vec3 col = mix(uColor * 0.65, vec3(1.0, 0.94, 0.90), core * 0.52) * uIntensity * dash;
  float a = clamp((core * 0.94 + sheath) * endFade, 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const DOME_VERT = `
varying vec3 vNorm;
varying vec3 vView;
varying vec3 vLocal;
void main() {
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNorm = normalize(normalMatrix * normal + vec3(1e-5));
  vView = normalize(-mv.xyz + vec3(1e-5));
  gl_Position = projectionMatrix * mv;
}`;

const DOME_FRAG = `
precision highp float;
uniform vec3 uColor;
uniform float uTime;
uniform float uOpacity;
varying vec3 vNorm;
varying vec3 vView;
varying vec3 vLocal;
void main() {
  float ndv = abs(dot(normalize(vNorm + vec3(1e-5)), normalize(vView + vec3(1e-5))));
  float fresnel = pow(max(0.0001, 1.0 - ndv), 2.1);
  // Crisp architectural hex/diamond firewall lattice on hemisphere
  float ang = atan(vLocal.z, vLocal.x);
  vec2 p = vec2(ang * 3.1831, vLocal.y * 8.5);
  float g1 = abs(fract(p.x + p.y * 0.5) - 0.5);
  float g2 = abs(fract(p.x - p.y * 0.5) - 0.5);
  float g3 = abs(fract(p.y) - 0.5);
  float edge = 1.0 - smoothstep(0.41, 0.49, max(max(g1, g2), g3));
  float scan = 0.85 + 0.15 * sin(vLocal.y * 14.0 - uTime * 3.2);
  float alpha = clamp((fresnel * 0.68 + edge * 0.24 + 0.05) * uOpacity * scan, 0.0, 0.72);
  // Keep luminance <= 0.85 so invulnerable shield frames cleanly without blinding bloom
  vec3 col = uColor * min(0.85, 0.58 + fresnel * 0.27);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const BEACON_VERT = `
attribute vec4 aBeacon;
attribute vec3 aBeaconCol;
varying vec2 vUv;
varying vec4 vBeacon;
varying vec3 vCol;
void main() {
  vUv = uv * 2.0 - 1.0;
  vBeacon = aBeacon;
  vCol = aBeaconCol;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}`;

const BEACON_FRAG = `
precision highp float;
uniform float uTime;
uniform float uLite;
varying vec2 vUv;
varying vec4 vBeacon;
varying vec3 vCol;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;

  float state = vBeacon.x;
  float ratio = clamp(vBeacon.y, 0.0, 1.0);
  float phase = vBeacon.z;
  float inten = clamp(vBeacon.w, 0.0, 1.0);

  float ang = atan(vUv.y, vUv.x);
  float normAng = fract(ang / 6.2831853 + 0.25);

  float outerRing = smoothstep(0.79, 0.84, r) * (1.0 - smoothstep(0.91, 0.96, r));
  float innerRing = smoothstep(0.46, 0.50, r) * (1.0 - smoothstep(0.55, 0.59, r));
  float centerPip = 1.0 - smoothstep(0.11, 0.17, r);
  float brackets = smoothstep(0.52, 0.72, cos(ang * 4.0));
  float ticks = uLite > 0.5 ? 0.0 : smoothstep(0.62, 0.88, cos(ang * 16.0))
    * smoothstep(0.64, 0.68, r) * (1.0 - smoothstep(0.74, 0.78, r));

  vec3 col = vCol;
  float alpha = 0.0;

  if (state < 0.5) {
    // Nominal 200 OK cyan telemetry halo
    float breathe = 0.80 + 0.20 * sin(uTime * 2.4 + phase);
    float sweep = 0.65 + 0.35 * cos(ang * 2.0 - uTime * 1.6 + phase);
    alpha = (outerRing * (0.48 + 0.36 * brackets) * sweep + innerRing * 0.42 + ticks * 0.34 + centerPip * 0.26) * breathe;
    col *= (0.78 + 0.20 * sweep);
  } else if (state < 1.5) {
    // Warning (<50% HP) amber load-stress ring with live HP arc
    float warnPulse = 0.74 + 0.26 * sin(uTime * 5.2 + phase);
    float seg = smoothstep(0.05, 0.32, cos(ang * 6.0 + uTime * 2.8 + phase));
    float hpArc = step(normAng, ratio);
    alpha = (outerRing * (0.28 + 0.58 * seg) + innerRing * (0.18 + 0.64 * hpArc) + ticks * 0.30) * warnPulse;
    col = mix(vCol * 0.72, vec3(1.0, 0.84, 0.36), hpArc * innerRing * 0.45);
  } else if (state < 2.5) {
    // Critical (<25% HP) pulsing crimson 500-ERR alarm beacon
    float strobe = 0.58 + 0.42 * sin(uTime * 11.5 + phase);
    float alarmBrk = smoothstep(0.28, 0.62, cos(ang * 4.0 - uTime * 4.6 + phase));
    float pulseWave = smoothstep(0.32, 0.42, r) * (1.0 - smoothstep(0.68, 0.82, r)) * strobe * 0.28;
    alpha = (outerRing * (0.42 + 0.54 * alarmBrk) + innerRing * 0.68 + centerPip * 0.52 + pulseWave) * (0.72 + 0.28 * strobe);
    col = mix(vCol, vec3(1.0, 0.45, 0.42), strobe * 0.35);
  } else if (state < 3.5) {
    // Rebooting Deploy Gate Inhibitor hologram ring with live radial respawn arc
    float arcMask = step(normAng, ratio);
    float headDist = abs(normAng - ratio);
    float headGlow = exp(-pow(max(0.0001, headDist * 22.0), 2.0)) * step(0.01, ratio);
    float bootPulse = 0.76 + 0.24 * sin(uTime * (3.2 + ratio * 5.0) + phase);
    float innerSpin = smoothstep(0.42, 0.78, cos(ang * 6.0 + uTime * 3.8 + phase));
    alpha = outerRing * (0.22 + 0.62 * arcMask * bootPulse + 0.34 * headGlow)
      + innerRing * (0.26 + 0.40 * innerSpin)
      + ticks * (0.22 + 0.34 * arcMask);
    col = mix(vCol * 0.42, mix(vCol, vec3(1.0, 0.90, 0.45), headGlow * 0.65), max(arcMask, headGlow));
  } else {
    // Invulnerable firewall-locked steady ring
    alpha = outerRing * (0.34 + 0.22 * brackets) + innerRing * 0.20;
    col *= 0.68;
  }

  alpha = clamp(alpha * inten, 0.0, 0.86);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(min(col, vec3(0.86)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function resolveOverlayRoot(b, overrideRoot) {
  if (overrideRoot) return overrideRoot;
  const host = b && b.tBody && b.tBody.inst && b.tBody.inst.parent;
  if (!host) return null;
  const root = host.parent || host;
  if (root && typeof root.getObjectByName === 'function') {
    const vfx = root.getObjectByName('vfx-root');
    if (vfx) return vfx;
  }
  return host;
}

function getOverlayPool(overlayRoot, initLite = _structuresLite) {
  if (!overlayRoot) return null;
  let p = scenePools.get(overlayRoot);
  if (!p) {
    const group = new THREE.Group();
    group.name = 'structure-overlays';
    overlayRoot.add(group);

    // 1 pooled InstancedMesh for all Tower, Inhibitor & Production Core floating holographic status beacons
    const beaconGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const beaconStateData = new Float32Array(MAX_BEACONS * 4);
    const beaconColData = new Float32Array(MAX_BEACONS * 3);
    const beaconStateAttr = new THREE.InstancedBufferAttribute(beaconStateData, 4);
    beaconStateAttr.setUsage(THREE.DynamicDrawUsage);
    const beaconColAttr = new THREE.InstancedBufferAttribute(beaconColData, 3);
    beaconColAttr.setUsage(THREE.DynamicDrawUsage);
    beaconGeo.setAttribute('aBeacon', beaconStateAttr);
    beaconGeo.setAttribute('aBeaconCol', beaconColAttr);

    const beaconMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uLite: { value: initLite ? 1.0 : 0.0 },
      },
      vertexShader: BEACON_VERT,
      fragmentShader: BEACON_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: true,
    });
    const beaconMesh = new THREE.InstancedMesh(beaconGeo, beaconMat, MAX_BEACONS);
    beaconMesh.name = 'structure-beacons';
    // Stage 1 off-clip dormant beacon instance at boot so Renderer.warmupShaders compiles BEACON_FRAG cleanly.
    _bMat4.makeScale(0.0001, 0.0001, 0.0001);
    _bMat4.setPosition(0, -1000, 0);
    beaconMesh.setMatrixAt(0, _bMat4);
    beaconMesh.count = 1;
    beaconMesh.visible = true;
    beaconMesh.renderOrder = 12;
    beaconMesh.frustumCulled = false;
    group.add(beaconMesh);

    p = {
      group,
      ringGeo: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      ringLiteGeo: new THREE.RingGeometry(0.93, 1.0, 28).rotateX(-Math.PI / 2),
      beamGeo: new THREE.CylinderGeometry(0.052, 0.052, 1, 12, 1, true),
      domeGeo: new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.60),
      domeLiteGeo: new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.60),
      beaconGeo,
      beaconMat,
      beaconMesh,
      beaconStateData,
      beaconColData,
      beaconStateAttr,
      beaconColAttr,
      beaconCount: 0,
      rings: [],
      beams: [],
      domes: [],
      turretYaw: new Map(),
      lastPlates: new Map(),
      ri: 0,
      bi: 0,
      di: 0,
    };
    scenePools.set(overlayRoot, p);

    // Pre-allocate 1 dormant range-ring, aggro-laser, and firewall-dome off-clip so boot warmup compiles all 3 shaders!
    const r0 = nextRing(p, !!initLite);
    r0.position.set(0, -1000, 0);
    r0.scale.setScalar(0.0001);
    if (r0.material && r0.material.uniforms && r0.material.uniforms.uAlpha) r0.material.uniforms.uAlpha.value = 0;

    const b0 = nextBeam(p, !!initLite);
    b0.position.set(0, -1000, 0);
    b0.scale.setScalar(0.0001);
    if (b0.material && b0.material.uniforms && b0.material.uniforms.uIntensity) b0.material.uniforms.uIntensity.value = 0;

    const d0 = nextDome(p, !!initLite);
    d0.position.set(0, -1000, 0);
    d0.scale.setScalar(0.0001);
    if (d0.material && d0.material.uniforms && d0.material.uniforms.uOpacity) d0.material.uniforms.uOpacity.value = 0;
  }
  p.ri = p.bi = p.di = 0;
  p.beaconCount = 0;
  return p;
}

function pushBeacon(p, x, y, z, yaw, radius, state, ratio, phase, intensity, hex) {
  if (!p || !p.beaconMesh || p.beaconCount >= MAX_BEACONS) return;
  const idx = p.beaconCount++;
  _bEuler.set(0, yaw, 0);
  _bQuat.setFromEuler(_bEuler);
  _bMat4.compose(_bPos.set(x, y, z), _bQuat, _bScale.set(radius, 1, radius));
  p.beaconMesh.setMatrixAt(idx, _bMat4);
  const sOff = idx * 4;
  p.beaconStateData[sOff] = state;
  p.beaconStateData[sOff + 1] = ratio;
  p.beaconStateData[sOff + 2] = phase;
  p.beaconStateData[sOff + 3] = intensity;
  _bCol.setHex(hex);
  const cOff = idx * 3;
  p.beaconColData[cOff] = _bCol.r;
  p.beaconColData[cOff + 1] = _bCol.g;
  p.beaconColData[cOff + 2] = _bCol.b;
}

export function disposeStructures(overlayRoot) {
  if (!overlayRoot) return;
  const p = scenePools.get(overlayRoot);
  if (!p) return;
  const disposeMeshList = (list) => {
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m.userData.stdMat) m.userData.stdMat.dispose();
      if (m.userData.liteMat) m.userData.liteMat.dispose();
    }
    list.length = 0;
  };
  disposeMeshList(p.rings);
  disposeMeshList(p.beams);
  disposeMeshList(p.domes);
  if (p.beaconMesh) {
    if (p.beaconMesh.parent) p.beaconMesh.parent.remove(p.beaconMesh);
    if (typeof p.beaconMesh.dispose === 'function') p.beaconMesh.dispose();
    p.beaconMesh = null;
  }
  if (p.beaconGeo) { p.beaconGeo.dispose(); p.beaconGeo = null; }
  if (p.beaconMat) { p.beaconMat.dispose(); p.beaconMat = null; }
  p.ringGeo.dispose();
  p.ringLiteGeo.dispose();
  p.beamGeo.dispose();
  p.domeGeo.dispose();
  p.domeLiteGeo.dispose();
  p.turretYaw.clear();
  p.lastPlates.clear();
  plateFlashes.clear();
  pendingPlateFlashes.length = 0;
  structKinetics.clear();
  if (p.group.parent) p.group.parent.remove(p.group);
  scenePools.delete(overlayRoot);
}

function createRingStdMat() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xff4a4a) },
      uAlpha: { value: 0.35 },
      uTime: { value: 0 },
      uDanger: { value: 0 },
    },
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createRingLiteMat() {
  return new THREE.MeshBasicMaterial({
    color: 0xff4a4a,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function nextRing(p, isLite) {
  let m = p.rings[p.ri++];
  if (!m) {
    const stdMat = isLite ? null : createRingStdMat();
    const liteMat = isLite ? createRingLiteMat() : null;
    m = new THREE.Mesh(isLite ? p.ringLiteGeo : p.ringGeo, isLite ? liteMat : stdMat);
    m.userData.stdMat = stdMat;
    m.userData.liteMat = liteMat;
    m.userData.isLite = !!isLite;
    m.renderOrder = 10;
    m.frustumCulled = false;
    p.group.add(m);
    p.rings.push(m);
  } else if (m.userData.isLite !== !!isLite) {
    if (isLite) {
      if (!m.userData.liteMat) m.userData.liteMat = createRingLiteMat();
      m.geometry = p.ringLiteGeo;
      m.material = m.userData.liteMat;
    } else {
      if (!m.userData.stdMat) m.userData.stdMat = createRingStdMat();
      m.geometry = p.ringGeo;
      m.material = m.userData.stdMat;
    }
    m.userData.isLite = !!isLite;
  }
  m.visible = true;
  return m;
}

function createBeamStdMat() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xff3040) },
      uTime: { value: 0 },
      uIntensity: { value: 1.45 },
      uSpeed: { value: 18.0 },
    },
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createBeamLiteMat() {
  return new THREE.MeshBasicMaterial({
    color: 0xff3040,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

function nextBeam(p, isLite) {
  let m = p.beams[p.bi++];
  if (!m) {
    const stdMat = isLite ? null : createBeamStdMat();
    const liteMat = isLite ? createBeamLiteMat() : null;
    m = new THREE.Mesh(p.beamGeo, isLite ? liteMat : stdMat);
    m.userData.stdMat = stdMat;
    m.userData.liteMat = liteMat;
    m.userData.isLite = !!isLite;
    m.renderOrder = 14;
    m.frustumCulled = false;
    p.group.add(m);
    p.beams.push(m);
  } else if (m.userData.isLite !== !!isLite) {
    if (isLite) {
      if (!m.userData.liteMat) m.userData.liteMat = createBeamLiteMat();
      m.material = m.userData.liteMat;
    } else {
      if (!m.userData.stdMat) m.userData.stdMat = createBeamStdMat();
      m.material = m.userData.stdMat;
    }
    m.userData.isLite = !!isLite;
  }
  m.visible = true;
  return m;
}

function createDomeStdMat() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x39c8ff) },
      uTime: { value: 0 },
      uOpacity: { value: 0.65 },
    },
    vertexShader: DOME_VERT,
    fragmentShader: DOME_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
}

function createDomeLiteMat() {
  return new THREE.MeshBasicMaterial({
    color: 0x39c8ff,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: true,
  });
}

function nextDome(p, isLite) {
  let m = p.domes[p.di++];
  if (!m) {
    const stdMat = isLite ? null : createDomeStdMat();
    const liteMat = isLite ? createDomeLiteMat() : null;
    m = new THREE.Mesh(isLite ? p.domeLiteGeo : p.domeGeo, isLite ? liteMat : stdMat);
    m.userData.stdMat = stdMat;
    m.userData.liteMat = liteMat;
    m.userData.isLite = !!isLite;
    m.renderOrder = 11;
    m.frustumCulled = false;
    p.group.add(m);
    p.domes.push(m);
  } else if (m.userData.isLite !== !!isLite) {
    if (isLite) {
      if (!m.userData.liteMat) m.userData.liteMat = createDomeLiteMat();
      m.geometry = p.domeLiteGeo;
      m.material = m.userData.liteMat;
    } else {
      if (!m.userData.stdMat) m.userData.stdMat = createDomeStdMat();
      m.geometry = p.domeGeo;
      m.material = m.userData.stdMat;
    }
    m.userData.isLite = !!isLite;
  }
  m.visible = true;
  return m;
}

function findTarget(st, tid) {
  if (!tid || !st) return null;
  return (st.champions && st.champions.get && st.champions.get(tid))
    || (st.units && st.units.get && st.units.get(tid))
    || null;
}

function resolveTargetXY(tgt, tid, myId, pred, minions, champs, out) {
  if (pred && myId && tid === myId && Number.isFinite(pred.x) && Number.isFinite(pred.y)) {
    out.x = pred.x;
    out.y = pred.y;
    return out;
  }
  if (minions && minions.has(tid)) {
    const ms = minions.get(tid);
    if (ms && Number.isFinite(ms.x) && Number.isFinite(ms.y)) {
      out.x = ms.x;
      out.y = ms.y;
      return out;
    }
  }
  if (champs && champs.has(tid)) {
    const cv = champs.get(tid);
    if (cv && Number.isFinite(cv.px) && Number.isFinite(cv.py)) {
      out.x = cv.px;
      out.y = cv.py;
      return out;
    }
  }
  out.x = tgt.x;
  out.y = tgt.y;
  return out;
}

function emitSmokePlume(b, x, y0, z, t, scale, seed, count, warmEmber) {
  for (let i = 0; i < count; i++) {
    const ph = (t * 0.42 + i / count + seed * 0.017) % 1;
    const sc = (0.28 + ph * 0.85) * (1 - ph * 0.52) * scale;
    if (warmEmber && i === 0 && ph < 0.25) {
      _c.setRGB(0.95, 0.46, 0.16);
    } else {
      const shade = 0.28 * (1 - ph * 0.42);
      _c.setRGB(shade, shade * 1.03, shade * 1.12);
    }
    b.smoke.add(
      x + ph * 0.28 * scale + Math.sin(t * 1.4 + i * 2.1 + seed) * 0.06,
      y0 + ph * 1.55 * scale,
      z + Math.cos(t * 1.1 + i * 1.7 + seed) * 0.06,
      ph * 3.1 + seed,
      sc,
      sc,
      sc,
      _c,
    );
  }
}

function emitChassisSpark(b, x, y, z, t, seed) {
  const pulse = Math.sin(t * 19.0 + seed * 5.3);
  if (pulse < 0.72) return;
  const sc = 0.22 + (pulse - 0.72) * 0.65;
  const isCyan = Math.sin(t * 7.3 + seed) > 0;
  _c.setHex(isCyan ? 0x72f6ff : 0xffc842);
  b.smoke.add(x, y, z, t * 8.0, sc, sc, sc, _c);
}

function emitRuinedArcSpark(b, x, z, t, seed, isCore) {
  const gate = Math.sin(t * 2.3 + seed * 3.1);
  if (gate <= 0.88) return;
  const burst = (gate - 0.88) / 0.12;
  const spread = isCore ? 0.95 : 0.52;
  const hMul = isCore ? 1.35 : 1.0;
  const stepAng = Math.floor(t * 12.0) * 1.37;
  for (let i = 0; i < 2; i++) {
    const ph = t * (21.0 + i * 7.0) + seed * 4.7 + i * 2.3;
    const flick = 0.5 + 0.5 * Math.sin(ph);
    if (flick < 0.22) continue;
    const ang = seed * 5.1 + i * 3.14159 + stepAng;
    const rad = spread * (0.28 + 0.72 * (0.5 + 0.5 * Math.cos(ph * 0.61)));
    const sx = x + Math.cos(ang) * rad;
    const sz = z + Math.sin(ang) * rad;
    const sy = (0.25 + 0.60 * (flick * 0.65 + burst * 0.35)) * hMul;
    const sc = (0.18 + 0.16 * flick) * (isCore ? 1.18 : 1.0);
    const isCyan = ((i + (Math.sin(t * 9.7 + seed) > 0 ? 1 : 0)) & 1) === 0;
    _c.setHex(isCyan ? 0x72f6ff : 0xffb833);
    b.smoke.add(sx, sy, sz, ph, sc, sc, sc, _c);
  }
}

/**
 * Synchronize all towers, Production Cores, progressive damage states, rubble, and pooled overlays.
 * st: state with .structures; b: batches from makeBatches; hp: HpBars; flashes: Map id->secs left; myTeam: team key.
 * opts: optional { lite, camX, camZ, hasCam } for lite overlay swapping and off-screen overlay/smoke culling.
 */
export function syncStructures(st, b, hp, flashes, dt, t, myTeam, cols, overlayRootArg = null, opts = null) {
  if (!st.structures || !st.structures.forEach) return;
  const structCount = typeof st.structures.size === 'number' ? st.structures.size : 1;
  if (structCount === 0) return; // Keep boot warmup overlays intact while in lobby/select

  const overlayRoot = resolveOverlayRoot(b, overlayRootArg);
  const isLite = (opts && opts.lite !== undefined) ? !!opts.lite : _structuresLite;
  const pool = getOverlayPool(overlayRoot, isLite);
  const hideBars = !!(opts && opts.hideBars);
  const cb = (opts && opts.colorblind !== undefined) ? !!opts.colorblind : isColorblindMode();
  const pal = getTeamPalette(cb);
  const pred = (opts && opts.pred) || null;
  const minionsMap = (opts && opts.minions) || null;
  const champsMap = (opts && opts.champs) || null;
  const safeDt = Math.max(0.001, Math.min(0.1, Number.isFinite(dt) ? dt : 0.016));
  const src = (typeof window !== 'undefined' && window.__three && window.__three.source) || null;
  const myId = (opts && opts.myId) || (src && src.localId) || null;
  const me = myId && st.champions && st.champions.get ? st.champions.get(myId) : null;
  const meX = (pred && me && !me.dead && Number.isFinite(pred.x)) ? pred.x : (me ? me.x : 0);
  const meY = (pred && me && !me.dead && Number.isFinite(pred.y)) ? pred.y : (me ? me.y : 0);
  const srvNow = (opts && Number.isFinite(opts.srvNow))
    ? opts.srvNow
    : (src && typeof src.srvNow === 'function' ? src.srvNow() : Date.now());
  const matchMs = (opts && Number.isFinite(opts.matchMs))
    ? opts.matchMs
    : (st.startedAt > 0 ? Math.max(0, srvNow - st.startedAt) : 0);
  const inhibRespawns = parseInhibitorRespawns(st.objectivesJson);

  // Relative & colorblind-aware status/danger hues
  const beaconNomHex = cb ? 0x39a8ff : 0x2ce6ff;
  const beaconWarnHex = cb ? 0xf0e442 : 0xffb833;
  const beaconCritHex = cb ? 0xff7a00 : 0xff2d44;
  const ledOkHex = cb ? 0x39a8ff : 0x46e878;
  const ledWarnHex = cb ? 0xf0e442 : 0xffb833;
  const ledCritHex = cb ? 0xff7a00 : 0xff3642;
  const ringLockHex = cb ? 0xff7a00 : 0xff2238;
  const ringInHex = cb ? 0xff9a00 : 0xff4a54;
  const ringProxHex = cb ? 0xffb422 : 0xff5258;

  if (pendingPlateFlashes.length > 0) {
    for (let i = 0; i < pendingPlateFlashes.length; i++) {
      const pf = pendingPlateFlashes[i];
      let bestId = null;
      let bestD = 180;
      st.structures.forEach((s, key) => {
        if (!s || s.kind === 'core' || s.kind === 'inhibitor' || s.alive === false) return;
        const d = Math.hypot((s.x || 0) - pf.x, (s.y || 0) - pf.y);
        if (d < bestD) { bestD = d; bestId = s.id || key; }
      });
      if (bestId) plateFlashes.set(bestId, Math.max(plateFlashes.get(bestId) || 0, pf.dur));
    }
    pendingPlateFlashes.length = 0;
  }

  let camX = 0;
  let camZ = 0;
  let hasCam = false;
  if (opts && opts.hasCam) {
    camX = opts.camX;
    camZ = opts.camZ;
    hasCam = true;
  } else if (me && Number.isFinite(meX) && Number.isFinite(meY)) {
    camX = meX * S;
    camZ = meY * S;
    hasCam = true;
  }

  st.structures.forEach((s, key) => {
    const id = s.id || key;
    const isAlly = !!(s.team && s.team === myTeam);
    const col = isAlly ? pal.allyUnit : (s.team === 'neutral' ? pal.neutral : pal.enemy);
    const dead = s.alive === false || s.hp <= 0;
    const isCore = s.kind === 'core';
    const isInhib = s.kind === 'inhibitor';
    const x = s.x * S;
    const z = s.y * S;
    const distSq = hasCam ? ((x - camX) * (x - camX) + (z - camZ) * (z - camZ)) : 0;
    const nearCam = !hasCam || distSq <= OVERLAY_CULL_DIST_SQ;
    const inRenderRange = !hasCam || distSq <= STRUCT_CULL_DIST_SQ;
    const seed = s.x * 0.031 + s.y * 0.017;
    const hpRatio = Math.max(0, Math.min(1, s.maxHp > 0 ? s.hp / s.maxHp : 1));
    const pulse = 0.75 + 0.25 * Math.sin(t * 2.2 + seed);

    const defYaw = s.team === 'blue' ? 2.35 : -0.78;
    const kin = getOrCreateKinetic(id, defYaw);
    if (kin.wasAlive === true && dead) {
      kin.collapseT = COLLAPSE_DUR;
      kin.collapseDir = Math.sin(seed * 9.1) * Math.PI;
    }
    kin.wasAlive = !dead;
    if (kin.recoilT > 0) kin.recoilT = Math.max(0, kin.recoilT - safeDt);
    if (kin.shotFlashT > 0) kin.shotFlashT = Math.max(0, kin.shotFlashT - safeDt);
    if (dead && kin.collapseT > 0) kin.collapseT = Math.max(0, kin.collapseT - safeDt);

    const f = Math.max(0, flashes.get(id) || 0);
    if (f > 0) flashes.set(id, Math.max(0, f - safeDt));
    const fl = f / 0.14;

    const platesLeft = dead ? 0 : turretPlatesRemaining(s, matchMs);
    const platesActive = platesLeft > 0;
    if (pool) {
      if (!dead && s.kind === 'tower' && s.tier === 1 && matchMs < TURRET_PLATE_END_MS) {
        const prevPlates = pool.lastPlates.get(id);
        if (prevPlates !== undefined && platesLeft < prevPlates) {
          plateFlashes.set(id, Math.max(plateFlashes.get(id) || 0, PLATE_FLASH_DUR));
        }
        pool.lastPlates.set(id, platesLeft);
      } else {
        pool.lastPlates.delete(id);
      }
    }

    let pfLeft = plateFlashes.get(id) || 0;
    if (pfLeft > 0) {
      const nextPf = pfLeft - safeDt;
      if (nextPf <= 0) plateFlashes.delete(id);
      else plateFlashes.set(id, nextPf);
    }
    const pf = pfLeft > 0 ? Math.min(1, pfLeft / PLATE_FLASH_DUR) : 0;

    // Distance-cull off-screen structure bodies & overlays before batch.add()
    if (!inRenderRange) return;

    const baseBodyHex = isAlly ? pal.allyBody : pal.enemyBody;
    _bodyCol.setHex(baseBodyHex);
    if (!dead && hpRatio < 0.60) {
      const charAmt = ((0.60 - hpRatio) / 0.60) * 0.34;
      _bodyCol.lerp(_charCol, charAmt);
    }
    if (!dead && pf > 0) {
      _bodyCol.lerp(_plateGoldCol, pf * 0.78);
    }

    // Resolve live attack target (if any) with predicted/smoothed coordinates
    let tgt = null;
    if (!dead && !isInhib && nearCam && s.targetId) {
      const cand = findTarget(st, s.targetId);
      if (cand && Number.isFinite(cand.x) && Number.isFinite(cand.y) && !cand.dead && cand.alive !== false) {
        tgt = cand;
        resolveTargetXY(cand, s.targetId, myId, pred, minionsMap, champsMap, _tgtXY);
      }
    }
    if (!tgt || (kin.rampId && s.targetId !== kin.rampId)) {
      kin.rampId = '';
      kin.rampHits = 0;
    }
    const simRamp = Number.isFinite(s._rampCount) ? s._rampCount : (Number.isFinite(s.ramp) ? s.ramp : 0);
    const rampLvl = tgt ? Math.min(4, Math.max(kin.rampHits, simRamp)) : 0;

    // Laser emitter origin (updated for aimed tower turret dish or grander Production Core)
    let beamSrcX = x;
    let beamSrcY = isCore ? (2.72 * CORE_SCALE) : TOWER_HEAD_Y;
    let beamSrcZ = z;

    if (dead) {
      const k = isCore ? 2.65 : isInhib ? 1.24 : 1.38;
      if (kin.collapseT > 0) {
        // 0.45s sinking & tilting structural collapse transition into rubble
        const cp = 1 - kin.collapseT / COLLAPSE_DUR;
        const ease = cp * cp;
        const lean = ease * 0.72;
        const cPitch = Math.cos(kin.collapseDir) * lean;
        const cRoll = Math.sin(kin.collapseDir) * lean + Math.sin(t * 48.0 + seed) * 0.04 * (1 - cp);
        const sinkY = -ease * (isCore ? 2.6 : isInhib ? 1.5 : 2.4);
        _bodyCol.lerp(_charCol, 0.45 + 0.45 * cp);
        const rubK = k * Math.min(1, 0.25 + cp * 0.95);
        b.rubble.add(x, 0, z, seed * 3.7, rubK, rubK, rubK, 0xbec4d2, fl);
        if (isCore) {
          b.cBody.add(x, sinkY, z, 0, CORE_SCALE, CORE_SCALE, CORE_SCALE, _bodyCol, 0, cPitch, cRoll);
          _c.set(col).multiplyScalar(0.55 * (1 - cp));
          b.cCrystal.add(x, sinkY, z, t * 0.72, CORE_SCALE, CORE_SCALE, CORE_SCALE, _c, 0, cPitch, cRoll);
        } else if (isInhib) {
          if (b.iBody) b.iBody.add(x, sinkY, z, 0, 1.0, 1.0, 1.0, _bodyCol, 0, cPitch, cRoll);
        } else {
          b.tBody.add(x, sinkY, z, 0, 1.0, 1.0, 1.0, _bodyCol, 0, cPitch, cRoll);
          _c.set(col).multiplyScalar(0.50 * (1 - cp));
          b.tCrystal.add(x, TOWER_HEAD_Y + sinkY, z, kin.yaw, 1.0, 1.0, 1.0, _c, 0, kin.pitch + cPitch, cRoll);
        }
        if (!isLite && nearCam) {
          emitSmokePlume(b, x, 0.40, z, t, isCore ? 1.85 : 1.15, seed, 3, true);
        }
      } else {
        b.rubble.add(x, 0, z, seed * 3.7, k, k, k, 0xbec4d2, fl);
      }
      if (!isLite && nearCam) {
        emitSmokePlume(b, x, 0.24, z, t, isCore ? 1.65 : isInhib ? 0.78 : 0.92, seed, isInhib ? 2 : 3, true);
        emitRuinedArcSpark(b, x, z, t, seed, isCore);
      }
      if (isInhib && nearCam) {
        const respawnAt = inhibRespawns[id] || 0;
        const remMs = respawnAt - srvNow;
        if (remMs > 0) {
          const totalMs = INHIBITOR.respawnMs || 300000;
          const prog = Math.max(0.05, Math.min(1, 1 - remMs / totalMs));
          const imminent = remMs <= (INHIBITOR.warnBeforeMs || 15000);
          if (b.iRings) {
            const ringScale = 0.50 + prog * 0.62;
            const ringY = 0.28 + prog * 1.25;
            const spin = imminent ? (t * 2.8 + seed) : (t * 1.15 + seed);
            _c.setHex(imminent ? 0xffcf40 : col).multiplyScalar(imminent ? (1.05 + 0.35 * pulse) : (0.55 + 0.30 * prog));
            b.iRings.add(x, ringY, z, spin, ringScale, ringScale, ringScale, _c, 0, 0.14, 0);
          }
          // Spinning rebooting holographic beacon ring above respawning Deploy Gate Inhibitor
          pushBeacon(
            pool,
            x,
            1.95 + 0.07 * Math.sin(t * 3.0 + seed),
            z,
            t * (imminent ? 2.4 : 1.15) + seed,
            1.12,
            3,
            prog,
            seed,
            0.96,
            imminent ? 0xffd23f : beaconNomHex,
          );
        }
      }
    } else if (isInhib) {
      if (b.iBody) b.iBody.add(x, 0, z, 0, 1.0, 1.0, 1.0, _bodyCol, fl);
      const bobY = 0.07 * Math.sin(t * 2.0 + seed);
      const crystalMult = s.invulnerable ? 0.40 : (1.22 + 0.22 * pulse);
      _c.set(col).multiplyScalar(crystalMult);
      if (b.iCrystal) b.iCrystal.add(x, bobY, z, t * 0.95 + seed, 1.0, 1.0, 1.0, _c, fl * 0.4);
      if (b.iRings && nearCam) {
        const ringY = 1.65 + bobY;
        const ringHex = !s.invulnerable && hpRatio < 0.35 ? beaconCritHex : col;
        const ringMult = s.invulnerable ? 0.32 : (0.92 + 0.20 * pulse);
        _c.set(ringHex).multiplyScalar(ringMult);
        b.iRings.add(x, ringY, z, -t * 1.05 + seed, 1.0, 1.0, 1.0, _c, 0, 0.28, 0.08);
      }
      if (pool && nearCam) {
        const bState = s.invulnerable ? 4 : hpRatio > 0.50 ? 0 : hpRatio > 0.25 ? 1 : 2;
        const bHex = bState === 4 ? 0x4ca8e8 : bState === 0 ? beaconNomHex : bState === 1 ? beaconWarnHex : beaconCritHex;
        const bRad = bState === 2 ? (0.98 + 0.06 * (0.5 + 0.5 * Math.sin(t * 11.5 + seed))) : 0.96;
        pushBeacon(
          pool,
          x,
          2.42 + bobY,
          z,
          -t * (bState === 2 ? 1.8 : 0.65) + seed,
          bRad,
          bState,
          hpRatio,
          seed,
          bState === 4 ? 0.55 : 0.88,
          bHex,
        );
      }
      if (!isLite && nearCam && hpRatio < 0.45) {
        emitSmokePlume(b, x + 0.42, 0.92, z, t, 0.68, seed + 1.5, 2, false);
        if (hpRatio < 0.25) {
          emitChassisSpark(b, x - 0.34, 1.25, z + 0.26, t, seed);
        }
      }
    } else if (isCore) {
      // Grander Production Core Nexus (1.42x scale -> clearly towers over lane turrets as the primary objective!)
      const shotFlash = kin.shotFlashT > 0 ? (kin.shotFlashT / SHOT_FLASH_DUR) : 0;
      const corePulseScale = CORE_SCALE * (1 + shotFlash * 0.028);
      b.cBody.add(x, 0, z, 0, CORE_SCALE, CORE_SCALE, CORE_SCALE, _bodyCol, fl);
      const bobY = 0.09 * Math.sin(t * 1.6 + seed);
      const crystalMult = s.invulnerable ? 0.42 : (1.30 + 0.24 * pulse + shotFlash * 0.75 + rampLvl * 0.16);
      _c.set(col).multiplyScalar(crystalMult);
      b.cCrystal.add(x, bobY, z, t * (tgt ? 1.45 : 0.72), corePulseScale, corePulseScale, corePulseScale, _c, Math.min(1, fl * 0.4 + shotFlash * 0.5));
      beamSrcY = (2.72 + bobY) * CORE_SCALE;

      // Counter-rotating tilted holographic uptime rings around Production Core reactor prism
      if (b.cRings && nearCam) {
        const ringY = (2.72 + bobY) * CORE_SCALE;
        const ringHex = !s.invulnerable && hpRatio < 0.35 ? beaconCritHex : col;
        const ringMult = s.invulnerable ? 0.32 : (0.98 + 0.22 * pulse + shotFlash * 0.45);
        _c.set(ringHex).multiplyScalar(ringMult);
        b.cRings.add(x, ringY, z - 0.02 * CORE_SCALE, t * 0.85 + seed, 1.48, 1.48, 1.48, _c, 0, 0.38, 0.06);
        _c.multiplyScalar(0.86);
        b.cRings.add(x, ringY, z - 0.02 * CORE_SCALE, -t * 1.25 - seed, 1.16, 1.16, 1.16, _c, 0, -0.38, -0.06);
      }

      // Floating holographic Production Core status beacon (unmistakable primary objective crown)
      if (pool && nearCam) {
        const bState = s.invulnerable ? 4 : hpRatio > 0.50 ? 0 : hpRatio > 0.25 ? 1 : 2;
        const bHex = bState === 4 ? 0x4ca8e8 : bState === 0 ? col : bState === 1 ? beaconWarnHex : beaconCritHex;
        const bRad = bState === 2 ? (1.62 + 0.10 * (0.5 + 0.5 * Math.sin(t * 11.5 + seed))) : 1.56;
        pushBeacon(
          pool,
          x,
          5.05 + 0.09 * Math.sin(t * 2.0 + seed),
          z,
          t * (bState === 2 ? 1.65 : 0.48) + seed,
          bRad,
          bState,
          hpRatio,
          seed,
          bState === 4 ? 0.56 : 0.92,
          bHex,
        );
      }

      // Progressive exhaust smoke on damaged Production Core (skipped on lite or off-screen)
      if (!isLite && nearCam && hpRatio < 0.45) {
        emitSmokePlume(b, x + 1.25, 1.10, z, t, 1.05, seed + 1.1, 2, false);
        if (hpRatio < 0.25) {
          emitSmokePlume(b, x - 1.25, 1.10, z, t, 1.15, seed + 4.2, 2, true);
          emitChassisSpark(b, x + 0.58, 1.90, z + 0.96, t, seed);
        }
      }
    } else {
      // Progressive structural tilt for critically damaged server-rack towers (< 30% HP)
      let tiltPitch = 0;
      let tiltRoll = 0;
      if (hpRatio < 0.30) {
        const dmg = (0.30 - hpRatio) / 0.30;
        const lean = dmg * 0.075;
        const dirA = Math.sin(seed * 9.1) * 3.14159;
        tiltPitch = Math.cos(dirA) * lean;
        tiltRoll = Math.sin(dirA) * lean;
        if (hpRatio < 0.15) {
          tiltRoll += Math.sin(t * 28.0 + seed) * 0.012;
        }
      }

      b.tBody.add(x, 0, z, 0, 1.0, 1.0, 1.0, _bodyCol, fl, tiltPitch, tiltRoll);

      // HP-reactive vertical status-LED bay: Green/Blue (>50%) -> Amber/Yellow (25-50%) -> Crimson/Orange strobe (<25%)
      if (b.tLedBay) {
        if (s.invulnerable) {
          _c.setHex(0x4ca8e8).multiplyScalar(0.62);
        } else if (hpRatio > 0.50) {
          _c.setHex(ledOkHex).multiplyScalar(0.82);
        } else if (hpRatio > 0.25) {
          _c.setHex(ledWarnHex).multiplyScalar(0.92);
        } else {
          const strobe = 1.02 + 0.34 * (0.5 + 0.5 * Math.sin(t * 14.0 + seed));
          _c.setHex(ledCritHex).multiplyScalar(strobe);
        }
        if (pf > 0) {
          _c.lerp(_plateGlowCol, pf * 0.88).multiplyScalar(1 + 0.42 * pf);
        }
        b.tLedBay.add(x, 0, z, 0, 1.0, 1.0, 1.0, _c, Math.max(fl * 0.5, pf * 0.35), tiltPitch, tiltRoll);
      }

      // Articulated top optical turret/dish head: smoothly yaws & pitches downward toward locked target
      let turretYaw = kin.yaw;
      if (nearCam) {
        const wantYaw = tgt
          ? Math.atan2(_tgtXY.x - s.x, _tgtXY.y - s.y)
          : defYaw + Math.sin(t * 0.55 + seed) * 0.72;
        let diff = wantYaw - kin.yaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        turretYaw = kin.yaw + diff * Math.min(1, safeDt * 10.0);
        kin.yaw = turretYaw;

        const horizD = tgt ? Math.max(0.5, Math.hypot(_tgtXY.x * S - x, _tgtXY.y * S - z)) : 6.0;
        const wantPitch = tgt ? Math.min(0.62, Math.atan2(TOWER_HEAD_Y - 0.88, horizD)) : 0.08;
        kin.pitch += (wantPitch - kin.pitch) * Math.min(1, safeDt * 10.0);
      }

      // Turret shot recoil kickback + upward barrel kick + dish HDR flash + ramp glow escalation
      const rec = kin.recoilT > 0 ? Math.sin((kin.recoilT / RECOIL_DUR) * Math.PI) : 0;
      const shotFlash = kin.shotFlashT > 0 ? (kin.shotFlashT / SHOT_FLASH_DUR) : 0;
      const sinY = Math.sin(turretYaw);
      const cosY = Math.cos(turretYaw);
      const recX = -sinY * rec * 0.14;
      const recZ = -cosY * rec * 0.14;
      const effPitch = kin.pitch - rec * 0.16;

      const emitterMult = s.invulnerable
        ? 0.36
        : tgt
          ? (1.42 + 0.26 * pulse + rampLvl * 0.20 + shotFlash * 0.90)
          : (0.86 + 0.06 * pulse + shotFlash * 0.70);
      _c.set(col);
      if (rampLvl >= 2) _c.lerp(_hotRampCol, Math.min(0.45, (rampLvl - 1) * 0.14));
      _c.multiplyScalar(emitterMult);
      b.tCrystal.add(
        x + recX,
        TOWER_HEAD_Y,
        z + recZ,
        turretYaw,
        1.0,
        1.0,
        1.0,
        _c,
        Math.min(1, fl * 0.4 + shotFlash * 0.65),
        effPitch + tiltPitch,
        tiltRoll,
      );

      // Compute exact aimed optical lens emitter tip for targeting laser origin
      const cosP = Math.cos(effPitch);
      const sinP = Math.sin(effPitch);
      beamSrcX = x + recX + sinY * cosP * 0.30;
      beamSrcY = TOWER_HEAD_Y - sinP * 0.30;
      beamSrcZ = z + recZ + cosY * cosP * 0.30;

      // Continuously rotating cooling-dish stabilizer ring (accelerates on target lock & ramp escalation!)
      const ringSpeed = s.invulnerable ? 0.55 : tgt ? (4.6 + rampLvl * 1.35) : 1.65;
      kin.ringAngle += safeDt * ringSpeed;
      _c.set(col);
      if (rampLvl >= 2) _c.lerp(_hotRampCol, Math.min(0.40, (rampLvl - 1) * 0.12));
      _c.multiplyScalar(s.invulnerable ? 0.30 : tgt ? (1.22 + 0.18 * pulse + rampLvl * 0.16 + shotFlash * 0.40) : 0.74);
      if (pf > 0) {
        _c.lerp(_plateGoldCol, pf * 0.90).multiplyScalar(1 + 0.55 * pf);
      }
      b.tRing.add(x, TOWER_HEAD_Y, z, kin.ringAngle + seed, 1.0, 1.0, 1.0, _c, 0, tiltPitch, tiltRoll);

      // Floating holographic status beacon above Server-Rack Tower
      if (pool && nearCam) {
        const bState = s.invulnerable ? 4 : hpRatio > 0.50 ? 0 : hpRatio > 0.25 ? 1 : 2;
        const bHex = pf > 0.15
          ? 0xffd23f
          : bState === 4 ? 0x4ca8e8 : bState === 0 ? beaconNomHex : bState === 1 ? beaconWarnHex : beaconCritHex;
        const bRad = bState === 2 ? (1.06 + 0.08 * (0.5 + 0.5 * Math.sin(t * 11.5 + seed))) : 1.04;
        pushBeacon(
          pool,
          x,
          3.88 + 0.08 * Math.sin(t * 2.4 + seed),
          z,
          t * (bState === 2 ? 1.85 : 0.55) + seed,
          bRad,
          bState,
          hpRatio,
          seed,
          bState === 4 ? 0.52 : 0.86,
          bHex,
        );
      }

      // Progressive exhaust smoke & chassis sparks at 50% and 25% HP thresholds (skipped on lite or off-screen)
      if (!isLite && nearCam && hpRatio < 0.50) {
        emitSmokePlume(b, x + 0.50, 1.62, z, t, 0.72, seed + 1.3, 2, false);
        if (hpRatio < 0.25) {
          emitSmokePlume(b, x - 0.50, 1.62, z, t, 0.86, seed + 5.7, 2, true);
          emitChassisSpark(b, x + 0.42, 2.05, z + 0.36, t, seed);
        }
      }
    }

    if (!dead && nearCam && !hideBars && hp && !s.invulnerable && (s.hp < s.maxHp || platesActive)) {
      _plateHpOpts.maxHp = s.maxHp || 0;
      _plateHpOpts.plates = platesActive ? TURRET_PLATES : 0;
      hp.add(
        x,
        isCore ? 5.65 : isInhib ? 3.2 : 5.3,
        z,
        isCore ? 2.6 : isInhib ? 1.9 : 1.8,
        platesActive ? 0.155 : 0.13,
        hpRatio,
        isAlly ? cols.ally : cols.foe,
        platesActive ? _plateHpOpts : null,
      );
    }

    if (!dead && pool && nearCam) {
      const atkRange = isCore ? (CORE.range || 650) : (TOWER.range || 600);

      // 1. Crisp tactical ground attack-range ring using predicted local position (colorblind-aware)
      if (!isInhib && me && !me.dead && s.team && !isAlly) {
        const d = Math.hypot(meX - s.x, meY - s.y);
        if (d <= atkRange + RANGE_WARN_PAD) {
          const ring = nextRing(pool, isLite);
          const targetingMe = !!(myId && s.targetId === myId);
          const inside = d <= atkRange;
          const baseR = atkRange * S;
          ring.position.set(x, 0.045, z);
          if (isLite) {
            if (targetingMe) {
              const p = 0.5 + 0.5 * Math.sin(t * 14);
              ring.scale.setScalar(baseR * (1 + 0.012 * p));
              ring.material.color.setHex(ringLockHex);
              ring.material.opacity = 0.72 + 0.22 * p;
            } else if (inside) {
              ring.scale.setScalar(baseR);
              ring.material.color.setHex(ringInHex);
              ring.material.opacity = 0.55;
            } else {
              const prox = Math.max(0, Math.min(1, 1 - (d - atkRange) / RANGE_WARN_PAD));
              ring.scale.setScalar(baseR);
              ring.material.color.setHex(ringProxHex);
              ring.material.opacity = 0.14 + 0.34 * prox;
            }
          } else {
            const u = ring.material.uniforms;
            u.uTime.value = t;
            if (targetingMe) {
              const p = 0.5 + 0.5 * Math.sin(t * 14);
              ring.scale.setScalar(baseR * (1 + 0.012 * p));
              u.uColor.value.setHex(ringLockHex);
              u.uAlpha.value = 0.72 + 0.22 * p;
              u.uDanger.value = 1.0;
            } else if (inside) {
              const p = 0.5 + 0.5 * Math.sin(t * 7.5);
              ring.scale.setScalar(baseR * (1 + 0.006 * p));
              u.uColor.value.setHex(ringInHex);
              u.uAlpha.value = 0.48 + 0.18 * p;
              u.uDanger.value = 0.45;
            } else {
              const prox = Math.max(0, Math.min(1, 1 - (d - atkRange) / RANGE_WARN_PAD));
              ring.scale.setScalar(baseR);
              u.uColor.value.setHex(ringProxHex);
              u.uAlpha.value = 0.12 + 0.34 * prox;
              u.uDanger.value = 0.0;
            }
          }
        }
      }

      // 2. Seamless Fresnel aggro targeting laser beam using predicted/smoothed target coords + ramp heat escalation
      if (tgt) {
        const beam = nextBeam(pool, isLite);
        _vA.set(beamSrcX, beamSrcY, beamSrcZ);
        _vB.set(_tgtXY.x * S, 0.88, _tgtXY.y * S);
        _vDir.subVectors(_vB, _vA);
        const len = _vDir.length();
        if (len > 0.05) {
          beam.position.addVectors(_vA, _vB).multiplyScalar(0.5);
          beam.quaternion.setFromUnitVectors(_up, _vDir.divideScalar(len));
          const targetingMe = !!(myId && s.targetId === myId);
          const beamHex = targetingMe ? pal.enemyDanger : (isAlly ? pal.allyUnit : pal.enemy);
          _c.setHex(beamHex);
          if (rampLvl >= 1) _c.lerp(_hotRampCol, Math.min(0.42, rampLvl * 0.10));
          if (isLite) {
            const th = (targetingMe ? 1.2 : 0.78) + rampLvl * 0.16;
            beam.scale.set(th, len, th);
            beam.material.color.copy(_c);
            beam.material.opacity = targetingMe ? 0.92 : 0.78;
          } else {
            const u = beam.material.uniforms;
            u.uTime.value = t;
            const p = 0.5 + 0.5 * Math.sin(t * (targetingMe ? 16 : 8));
            const th = (targetingMe ? (1.22 + 0.30 * p) : 0.84) + rampLvl * 0.22;
            beam.scale.set(th, len, th);
            u.uColor.value.copy(_c);
            u.uIntensity.value = Math.min(2.45, (targetingMe ? 1.62 : 1.30) + rampLvl * 0.22 + p * 0.22);
            u.uSpeed.value = (targetingMe ? 24.0 : 16.0) + rampLvl * 5.0;
          }
        } else {
          beam.visible = false;
        }
      }

      // 3. Fresnel-rimmed hexagonal firewall dome for invulnerable structures (relative & colorblind-aware)
      if (s.invulnerable) {
        const dome = nextDome(pool, isLite);
        const rad = (isCore ? 2.68 : isInhib ? 1.38 : 1.48) * (1 + 0.018 * Math.sin(t * 3.0 + seed));
        const domeHex = isAlly ? pal.allyUnit : pal.enemy;
        dome.position.set(x, 0.02, z);
        dome.scale.set(rad, rad * 1.18, rad);
        if (isLite) {
          dome.material.color.setHex(domeHex);
          dome.material.opacity = 0.22;
        } else {
          const u = dome.material.uniforms;
          u.uTime.value = t;
          u.uColor.value.setHex(domeHex);
          u.uOpacity.value = 0.55 + 0.14 * (0.5 + 0.5 * Math.sin(t * 3.8 + seed));
        }
      }
    }
  });

  if (pool) {
    for (let i = pool.ri; i < pool.rings.length; i++) pool.rings[i].visible = false;
    for (let i = pool.bi; i < pool.beams.length; i++) pool.beams[i].visible = false;
    for (let i = pool.di; i < pool.domes.length; i++) pool.domes[i].visible = false;
    if (pool.beaconMesh && pool.beaconMat) {
      pool.beaconMat.uniforms.uTime.value = t;
      pool.beaconMat.uniforms.uLite.value = isLite ? 1.0 : 0.0;
      pool.beaconMesh.count = pool.beaconCount;
      pool.beaconMesh.visible = pool.beaconCount > 0;
      if (pool.beaconCount > 0) {
        pool.beaconMesh.instanceMatrix.needsUpdate = true;
        pool.beaconStateAttr.needsUpdate = true;
        pool.beaconColAttr.needsUpdate = true;
      }
    }
  }
}
