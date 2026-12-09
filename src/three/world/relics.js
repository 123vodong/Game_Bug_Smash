// world/relics.js - map relic shrines (Energy Coffee, Golden Rubber Duck, Speed Patch):
// sculpted beveled octagonal pedestals, rotating wireframe holo-rings, holographic
// cooldown/ready progress arcs, and bobbing sculpted 3D dev-prop icons (ceramic espresso
// cup, rubber duck, lightning patch badge) with smooth visibility easing on pickup.
// Zero per-frame allocations (relicsJson parsed only when string changes).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S } from './ground.js';
import { makeWorldGlowMaterial } from './util.js';
import { injectWorldFogOfWar } from './vision.js';

const CAP = 16;
const COOL = 60000; // 60s relic respawn mirrors OfflineSim & server

// Shrine archetypes: 0 = Energy Coffee, 1 = Golden Rubber Duck, 2 = Speed Patch
const SHRINE_TINT = [
  [0.95, 0.62, 0.24], // Energy Coffee: warm espresso-amber
  [0.98, 0.82, 0.24], // Golden Rubber Duck: bright gold
  [0.24, 0.84, 0.96], // Speed Patch: electric cyan
];

const _tmpCol = new THREE.Color();

function prep(g0, hex, glow = 0) {
  const g = g0.index ? g0.toNonIndexed() : g0;
  if (g !== g0) g0.dispose();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  _tmpCol.setHex(hex);
  const cArr = new Float32Array(n * 3);
  const gArr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    cArr[i * 3] = _tmpCol.r;
    cArr[i * 3 + 1] = _tmpCol.g;
    cArr[i * 3 + 2] = _tmpCol.b;
    gArr[i] = glow;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(gArr, 1));
  return g;
}

function taperPrism(wBot, dBot, wTop, dTop, h, hex, glow = 0) {
  const g = new THREE.CylinderGeometry(0.70710678, 0.70710678, h, 4, 1);
  g.rotateY(Math.PI * 0.25);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const top = pos.getY(i) > 0;
    pos.setX(i, pos.getX(i) * (top ? wTop : wBot));
    pos.setZ(i, pos.getZ(i) * (top ? dTop : dBot));
  }
  g.computeVertexNormals();
  return prep(g, hex, glow);
}

function taperCyl(rTop, rBot, h, segs, hex, glow = 0) {
  return prep(new THREE.CylinderGeometry(rTop, rBot, h, segs, 1), hex, glow);
}

function lathe(pts, segs, hex, glow = 0) {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const g = new THREE.LatheGeometry(vecs, segs);
  g.computeVertexNormals();
  return prep(g, hex, glow);
}

function sphere(r, ws, hs, hex, glow = 0) {
  return prep(new THREE.SphereGeometry(r, ws, hs), hex, glow);
}

function torusArc(r, tube, rSeg, tSeg, arc, hex, glow = 0) {
  return prep(new THREE.TorusGeometry(r, tube, rSeg, tSeg, arc), hex, glow);
}

function mergeList(parts) {
  const geo = mergeGeometries(parts, false);
  for (let i = 0; i < parts.length; i++) parts[i].dispose();
  return geo;
}

/** Deterministic shrine archetype mapping: top -> Coffee, mid -> Golden Duck, bot -> Speed Patch. */
function relicKind(rl, idx) {
  const tag = String((rl && (rl.kind || rl.type || rl.id)) || '').toLowerCase();
  if (tag.indexOf('coffee') !== -1 || tag.indexOf('top') !== -1) return 0;
  if (tag.indexOf('duck') !== -1 || tag.indexOf('mid') !== -1) return 1;
  if (tag.indexOf('patch') !== -1 || tag.indexOf('speed') !== -1 || tag.indexOf('bot') !== -1) return 2;
  return idx % 3;
}

/** Sculpted beveled octagonal pedestal with recessed emitter core and 4 angled cradle prongs. */
function buildPedestalGeo() {
  const octRot = Math.PI / 8;
  const p = [
    // Two-tier chamfered octagonal stone/steel plinth
    lathe([
      [0.37, 0.000],
      [0.34, 0.036],
      [0.30, 0.048],
      [0.27, 0.052],
      [0.25, 0.084],
      [0.21, 0.092],
      [0.17, 0.070],
      [0.01, 0.070],
    ], 8, 0x374254).rotateY(octRot),
    // Dark recessed octagonal holo-emitter lens plate
    taperCyl(0.175, 0.18, 0.012, 8, 0x131b26).rotateY(octRot).translate(0, 0.072, 0),
    // Brushed outer chamfer collar trim
    lathe([
      [0.345, 0.034],
      [0.315, 0.050],
      [0.290, 0.050],
      [0.315, 0.034],
    ], 8, 0x62738c).rotateY(octRot),
  ];
  // Four chamfered metallic cradle prongs curving slightly inward around the projection zone
  for (let i = 0; i < 4; i++) {
    const a = octRot + i * (Math.PI * 0.5);
    const prong = taperPrism(0.056, 0.048, 0.032, 0.026, 0.115, 0x56657c)
      .rotateX(-0.34)
      .rotateY(a)
      .translate(Math.sin(a) * 0.245, 0.112, Math.cos(a) * 0.245);
    const tip = taperPrism(0.028, 0.020, 0.022, 0.016, 0.016, 0x7be0a8, 0.58)
      .rotateX(-0.34)
      .rotateY(a)
      .translate(Math.sin(a) * 0.228, 0.165, Math.cos(a) * 0.228);
    p.push(prong, tip);
  }
  return mergeList(p);
}

/** Dual-axis rotating wireframe holo-ring geometry (renders crisply with wireframe: true). */
function buildWireframeHoloGeo() {
  const outer = new THREE.TorusGeometry(0.24, 0.014, 4, 8);
  const inner = new THREE.TorusGeometry(0.185, 0.010, 4, 8);
  inner.rotateX(Math.PI * 0.38);
  inner.rotateY(Math.PI * 0.22);
  const g1 = outer.index ? outer.toNonIndexed() : outer;
  const g2 = inner.index ? inner.toNonIndexed() : inner;
  if (g1 !== outer) outer.dispose();
  if (g2 !== inner) inner.dispose();
  if (g1.attributes.uv) g1.deleteAttribute('uv');
  if (g2.attributes.uv) g2.deleteAttribute('uv');
  const merged = mergeGeometries([g1, g2], false);
  g1.dispose();
  g2.dispose();
  return merged;
}

/** Icon 0: Sculpted ceramic espresso cup with saucer, rim highlight, handle, and rising steam curls. */
function buildCoffeeIconGeo() {
  const p = [
    // Porcelain saucer disc
    lathe([
      [0.001, -0.095],
      [0.088, -0.095],
      [0.125, -0.076],
      [0.118, -0.070],
      [0.070, -0.082],
    ], 10, 0xd8dce4),
    // Tapered curved ceramic espresso cup
    lathe([
      [0.056, -0.080],
      [0.078, -0.058],
      [0.092, 0.048],
      [0.098, 0.068],
      [0.084, 0.070],
      [0.078, 0.040],
    ], 10, 0xf2eee6),
    // Bright glazed ceramic rim highlight
    torusArc(0.091, 0.010, 5, 10, Math.PI * 2, 0xffffff, 0.42).rotateX(Math.PI * 0.5).translate(0, 0.069, 0),
    // Warm amber energy stripe + dark espresso crema fill
    taperCyl(0.092, 0.088, 0.026, 10, 0xff9b38, 0.55).translate(0, -0.005, 0),
    taperCyl(0.078, 0.074, 0.012, 10, 0x4a2410).translate(0, 0.046, 0),
    // Curved porcelain D-handle
    torusArc(0.042, 0.012, 5, 8, Math.PI * 1.15, 0xf2eee6)
      .rotateZ(-Math.PI * 0.57)
      .translate(0.088, -0.004, 0),
    // Stylized rising energy-steam curls above the cup
    taperPrism(0.016, 0.016, 0.008, 0.008, 0.075, 0xffcf78, 0.68).rotateZ(0.28).translate(-0.025, 0.115, 0),
    taperPrism(0.014, 0.014, 0.007, 0.007, 0.068, 0xffcf78, 0.68).rotateZ(-0.26).translate(0.028, 0.128, 0.01),
  ];
  return mergeList(p);
}

/** Icon 1: Sculpted Golden Rubber Duck (sphere/lathe body, head, swept wings, tail flick, orange beak). */
function buildDuckIconGeo() {
  const p = [
    // Plump sculpted golden body + upward tail flick
    sphere(0.108, 9, 7, 0xffd23f, 0.28).scale(1.25, 0.88, 0.98).translate(-0.01, -0.02, 0),
    taperCyl(0.016, 0.056, 0.085, 6, 0xf5b91a, 0.24).rotateZ(0.76).translate(-0.125, 0.022, 0),
    // Sculpted spherical head + glossy dark eyes
    sphere(0.072, 9, 7, 0xffdc52, 0.32).translate(0.078, 0.088, 0),
    sphere(0.014, 5, 4, 0x141821).translate(0.126, 0.108, 0.044),
    sphere(0.014, 5, 4, 0x141821).translate(0.126, 0.108, -0.044),
    // Swept sculpted side wings
    sphere(0.062, 6, 5, 0xf2b518, 0.22).scale(1.25, 0.62, 0.36).rotateY(0.24).translate(-0.02, -0.004, 0.095),
    sphere(0.062, 6, 5, 0xf2b518, 0.22).scale(1.25, 0.62, 0.36).rotateY(-0.24).translate(-0.02, -0.004, -0.095),
    // Tapered bright orange rubber duck bill
    taperPrism(0.028, 0.054, 0.012, 0.036, 0.062, 0xff7b1c, 0.30).rotateZ(-Math.PI * 0.5).translate(0.160, 0.080, 0),
  ];
  return mergeList(p);
}

/** Icon 2: Sculpted Speed Patch hexagonal/octagonal badge with double-sided 3D lightning bolt. */
function buildPatchIconGeo() {
  const p = [
    // Chamfered octagonal patch shield medallion
    taperCyl(0.145, 0.145, 0.034, 8, 0x1a2c40).rotateX(Math.PI * 0.5),
    torusArc(0.146, 0.016, 5, 8, Math.PI * 2, 0x4edcff, 0.56),
    // Inner tech backing plate
    taperCyl(0.115, 0.115, 0.040, 8, 0x243b54).rotateX(Math.PI * 0.5),
    // Bold double-sided 3D jagged lightning bolt protruding cleanly from both faces
    taperPrism(0.052, 0.064, 0.024, 0.058, 0.115, 0xffe44d, 0.72).rotateZ(-0.42).translate(-0.015, 0.055, 0),
    taperPrism(0.082, 0.066, 0.082, 0.060, 0.030, 0xffe44d, 0.72).translate(0.0, 0.002, 0),
    taperPrism(0.024, 0.058, 0.052, 0.064, 0.115, 0xffe44d, 0.72).rotateZ(-0.42).translate(0.016, -0.052, 0),
  ];
  return mergeList(p);
}

function makeStandardGlowMaterial(roughness, metalness, visionUniforms) {
  return makeWorldGlowMaterial(roughness, metalness, visionUniforms);
}

function makePadArcMaterial(uTime, visionUniforms, world) {
  const fallbackFowTex = visionUniforms ? null : (() => {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  })();
  const W = ((world && world.w) || 6000) * S;
  const H = ((world && world.h) || 6000) * S;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      tVision: visionUniforms ? visionUniforms.tVision : { value: fallbackFowTex },
      uVisionOn: visionUniforms ? visionUniforms.uVisionOn : { value: 0.0 },
      uFowWorld: (visionUniforms && visionUniforms.uWorld) ? visionUniforms.uWorld : { value: new THREE.Vector2(W, H) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
    vertexShader: `
      attribute vec4 aState;
      attribute vec3 aTint;
      varying vec2 vUv;
      varying vec4 vState;
      varying vec3 vTint;
      varying vec3 vWPos;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vState = aState;
        vTint = aTint;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime;
      uniform sampler2D tVision;
      uniform float uVisionOn;
      uniform vec2 uFowWorld;
      varying vec2 vUv;
      varying vec4 vState;
      varying vec3 vTint;
      varying vec3 vWPos;

      float sdOctagon(vec2 p) {
        vec2 a = abs(p);
        return max(max(a.x, a.y), (a.x + a.y) * 0.70710678);
      }

      void main() {
        float oct = sdOctagon(vUv);
        if (oct > 1.0) discard;

        float vis = clamp(vState.x, 0.0, 1.0);
        float prog = clamp(vState.y, 0.0, 1.0);
        float phase = vState.z;
        float ready = vState.w;

        float ring = smoothstep(0.68, 0.75, oct) * (1.0 - smoothstep(0.87, 0.94, oct));
        float innerGlow = (1.0 - smoothstep(0.0, 0.66, oct));
        float ang = atan(vUv.y, vUv.x);
        float normAng = fract(ang / 6.2831853 + 0.25);

        vec3 col;
        float alpha;
        if (ready > 0.5) {
          float pulse = 0.74 + 0.26 * sin(uTime * 3.0 + phase);
          float dash = 0.70 + 0.30 * smoothstep(0.2, 0.8, cos(ang * 8.0 - uTime * 1.8));
          col = mix(vTint, vec3(0.42, 0.94, 0.58), 0.28);
          alpha = (ring * 0.68 * dash + innerGlow * 0.24) * pulse * (0.25 + 0.75 * vis);
        } else {
          float arc = step(normAng, prog);
          float head = exp(-pow(max(0.0001, abs(normAng - prog) * 24.0), 2.0)) * step(0.01, prog);
          col = mix(vTint * 0.35, vTint, max(arc, head));
          alpha = ring * (0.16 + 0.54 * arc + 0.24 * head) + innerGlow * 0.08 * prog;
        }

        // Fog of War dimming across relic holo rings
        vec2 fowUv = clamp(vWPos.xz / max(uFowWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
        float fowOn = clamp(uVisionOn, 0.0, 1.0);
        float fowVis = mix(1.0, clamp(texture2D(tVision, fowUv).r, 0.0, 1.0), fowOn);
        float fowClear = smoothstep(0.06, 0.92, fowVis);
        col = min(col, vec3(0.84)) * mix(0.22, 1.0, fowClear);
        alpha = clamp(alpha, 0.0, 0.84) * mix(0.42, 1.0, fowClear);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function makeRelics(visionUniforms = null, world = null) {
  const sharedLiteMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  injectWorldFogOfWar(sharedLiteMat, visionUniforms);

  const pedStdMat = makeStandardGlowMaterial(0.44, 0.48, visionUniforms);
  const pedestal = new THREE.InstancedMesh(buildPedestalGeo(), pedStdMat, CAP);
  pedestal.name = 'relic-pedestal';
  pedestal.receiveShadow = true;
  pedestal.castShadow = false;
  pedestal.frustumCulled = false;
  pedestal.count = 0;
  pedestal.matrixAutoUpdate = false;
  pedestal.updateMatrix();
  pedestal.userData._altMaterials = [pedStdMat, sharedLiteMat];

  const uTime = { value: 0 };
  const padGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const stateData = new Float32Array(CAP * 4);
  const tintData = new Float32Array(CAP * 3);
  const stateAttr = new THREE.InstancedBufferAttribute(stateData, 4);
  const tintAttr = new THREE.InstancedBufferAttribute(tintData, 3);
  stateAttr.setUsage(THREE.DynamicDrawUsage);
  tintAttr.setUsage(THREE.StaticDrawUsage);
  padGeo.setAttribute('aState', stateAttr);
  padGeo.setAttribute('aTint', tintAttr);

  const padArc = new THREE.InstancedMesh(padGeo, makePadArcMaterial(uTime, visionUniforms, world), CAP);
  padArc.name = 'relic-pad-arc';
  padArc.castShadow = false;
  padArc.receiveShadow = false;
  padArc.frustumCulled = false;
  padArc.count = 0;
  padArc.matrixAutoUpdate = false;
  padArc.updateMatrix();

  const holoMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    wireframe: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
  injectWorldFogOfWar(holoMat, visionUniforms, { mode: 'additive', dimMin: 0.18 });
  const holoRing = new THREE.InstancedMesh(buildWireframeHoloGeo(), holoMat, CAP);
  holoRing.name = 'relic-holo-ring';
  holoRing.castShadow = false;
  holoRing.receiveShadow = false;
  holoRing.frustumCulled = false;
  holoRing.count = 0;
  holoRing.matrixAutoUpdate = false;
  holoRing.updateMatrix();

  const coffeeStdMat = makeStandardGlowMaterial(0.32, 0.22, visionUniforms);
  const duckStdMat = makeStandardGlowMaterial(0.30, 0.32, visionUniforms);
  const patchStdMat = makeStandardGlowMaterial(0.34, 0.42, visionUniforms);
  const iconCoffee = new THREE.InstancedMesh(buildCoffeeIconGeo(), coffeeStdMat, CAP);
  const iconDuck = new THREE.InstancedMesh(buildDuckIconGeo(), duckStdMat, CAP);
  const iconPatch = new THREE.InstancedMesh(buildPatchIconGeo(), patchStdMat, CAP);
  iconCoffee.name = 'relic-icon-coffee';
  iconDuck.name = 'relic-icon-duck';
  iconPatch.name = 'relic-icon-patch';
  iconCoffee.castShadow = iconDuck.castShadow = iconPatch.castShadow = false;
  iconCoffee.receiveShadow = iconDuck.receiveShadow = iconPatch.receiveShadow = false;
  iconCoffee.frustumCulled = iconDuck.frustumCulled = iconPatch.frustumCulled = false;
  iconCoffee.count = iconDuck.count = iconPatch.count = 0;
  iconCoffee.matrixAutoUpdate = iconDuck.matrixAutoUpdate = iconPatch.matrixAutoUpdate = false;
  iconCoffee.updateMatrix();
  iconDuck.updateMatrix();
  iconPatch.updateMatrix();
  iconCoffee.userData._altMaterials = [coffeeStdMat, sharedLiteMat];
  iconDuck.userData._altMaterials = [duckStdMat, sharedLiteMat];
  iconPatch.userData._altMaterials = [patchStdMat, sharedLiteMat];
  const iconMeshes = [iconCoffee, iconDuck, iconPatch];
  const iconStdMats = [coffeeStdMat, duckStdMat, patchStdMat];
  const iconCounts = new Int32Array(3);

  // Pre-allocated math & easing state (zero per-frame allocations)
  const _m = new THREE.Matrix4();
  const _qId = new THREE.Quaternion();
  const _qY = new THREE.Quaternion();
  const _qTilt = new THREE.Quaternion();
  const _qSpin = new THREE.Quaternion();
  const _up = new THREE.Vector3(0, 1, 0);
  const _axX = new THREE.Vector3(1, 0, 0);
  const _axZ = new THREE.Vector3(0, 0, 1);
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _c = new THREE.Color();

  const vis = new Float32Array(CAP);
  const inited = new Uint8Array(CAP);
  const lastPosX = new Float32Array(CAP).fill(NaN);
  const lastPosZ = new Float32Array(CAP).fill(NaN);
  const lastKind = new Int8Array(CAP).fill(-1);
  let lastCount = -1;
  let lastT = 0;
  let rawKey = null;
  let cache = null;

  const group = new THREE.Group();
  group.name = 'relics';
  group.add(pedestal, padArc, holoRing, iconCoffee, iconDuck, iconPatch);

  let isLiteMode = false;
  let curHasShadow = true;
  const setLite = (lt) => {
    const isLite = !!lt;
    isLiteMode = isLite;
    pedestal.material = isLite ? sharedLiteMat : pedStdMat;
    pedestal.castShadow = false;
    pedestal.receiveShadow = !isLite && curHasShadow;
    holoRing.visible = !isLite;
    for (let i = 0; i < 3; i++) {
      const im = iconMeshes[i];
      const sm = iconStdMats[i];
      im.material = isLite ? sharedLiteMat : sm;
      im.castShadow = false;
      im.receiveShadow = false;
    }
  };
  const setQuality = (s) => {
    const isLite = !!(s && s.lite);
    curHasShadow = !isLite && (!s || s.shadow !== 'off');
    setLite(isLite);
  };
  group.userData.setLite = setLite;
  group.userData.setQuality = setQuality;

  return {
    group,
    setLite,
    setQuality,
    update(ctx) {
      const st = ctx && ctx.state;
      if (!st) return;

      let list = Array.isArray(st.relics) ? st.relics : null;
      if (!list) {
        const raw = st.relicsJson || '';
        if (raw !== rawKey) {
          rawKey = raw;
          cache = null;
          if (raw) {
            try { cache = JSON.parse(raw); } catch (e) { cache = null; }
          }
        }
        list = cache;
      }

      const n = Array.isArray(list) ? Math.min(CAP, list.length) : 0;
      const t = ctx.t || 0;
      const dt = Math.min(0.1, Math.max(0.001, ctx.dtSec != null ? ctx.dtSec : (t - lastT)));
      lastT = t;
      const now = ctx.srvNow || 0;
      uTime.value = t;

      pedestal.count = n;
      padArc.count = n;
      iconCounts[0] = 0;
      iconCounts[1] = 0;
      iconCounts[2] = 0;
      let holoCount = 0;
      const countChanged = n !== lastCount;
      let posDirty = countChanged;
      let tintDirty = countChanged;
      let stateDirty = countChanged;

      for (let i = 0; i < n; i++) {
        const rl = list[i];
        const x = rl.x * S;
        const z = rl.y * S;
        const kind = relicKind(rl, i);
        const ready = (rl.upAt || 0) <= now;
        const tint = SHRINE_TINT[kind];

        // Smooth visibility transition on pickup / respawn
        if (!inited[i]) {
          vis[i] = ready ? 1 : 0;
          inited[i] = 1;
        } else {
          const target = ready ? 1 : 0;
          const step = dt * 6.0;
          if (vis[i] < target) vis[i] = Math.min(target, vis[i] + step);
          else if (vis[i] > target) vis[i] = Math.max(target, vis[i] - step);
        }

        const v = vis[i];
        const smooth = v * v * (3 - 2 * v);
        const popScale = smooth * (1 + 0.12 * Math.sin(v * Math.PI));

        // 1. Static beveled pedestal & pad-arc transform (uploaded ONLY when shrine position/count changes)
        if (lastPosX[i] !== x || lastPosZ[i] !== z || countChanged) {
          lastPosX[i] = x;
          lastPosZ[i] = z;
          _m.compose(_p.set(x, 0.002, z), _qId, _s.set(1, 1, 1));
          pedestal.setMatrixAt(i, _m);
          _m.compose(_p.set(x, 0.095, z), _qId, _s.set(0.36, 1, 0.36));
          padArc.setMatrixAt(i, _m);
          posDirty = true;
        }

        // 2. Static shrine tint & dirty-tracked holographic pad progress / ready state
        if (lastKind[i] !== kind || countChanged) {
          lastKind[i] = kind;
          const tIdx = i * 3;
          tintData[tIdx] = tint[0];
          tintData[tIdx + 1] = tint[1];
          tintData[tIdx + 2] = tint[2];
          tintDirty = true;
        }
        const prog = ready ? 1 : Math.max(0, Math.min(1, 1 - ((rl.upAt - now) / COOL)));
        const readyF = ready ? 1 : 0;
        const phase = i * 1.63;
        const sIdx = i * 4;
        if (
          Math.abs(stateData[sIdx] - smooth) > 0.001
          || Math.abs(stateData[sIdx + 1] - prog) > 0.002
          || stateData[sIdx + 2] !== phase
          || stateData[sIdx + 3] !== readyF
        ) {
          stateData[sIdx] = smooth;
          stateData[sIdx + 1] = prog;
          stateData[sIdx + 2] = phase;
          stateData[sIdx + 3] = readyF;
          stateDirty = true;
        }

        // 3. Rotating wireframe holo-ring + bobbing sculpted 3D dev-prop icon (while visible)
        if (smooth > 0.002) {
          const bob = Math.sin(t * 2.5 + i * 1.4) * 0.055;
          const liftOut = (1 - smooth) * 0.12;
          const baseY = 0.36 + bob + liftOut;

          // Wireframe holo-ring orbiting on a gently precessing tilt (skipped on lite)
          if (!isLiteMode) {
            _qY.setFromAxisAngle(_up, t * 1.35 + i * 1.1);
            _qTilt.setFromAxisAngle(_axX, 0.42 + 0.18 * Math.sin(t * 1.1 + i));
            _qSpin.setFromAxisAngle(_axZ, t * 0.85);
            _qY.multiply(_qTilt).multiply(_qSpin);
            _m.compose(_p.set(x, baseY, z), _qY, _s.set(popScale, popScale, popScale));
            holoRing.setMatrixAt(holoCount, _m);
            holoRing.setColorAt(holoCount, _c.setRGB(tint[0], tint[1], tint[2]));
            holoCount++;
          }

          // Sculpted 3D dev-prop icon rotating smoothly inside the holo-ring
          _qY.setFromAxisAngle(_up, t * 1.65 + i * 1.2 + (1 - smooth) * 2.6);
          _qTilt.setFromAxisAngle(_axZ, Math.sin(t * 1.8 + i) * 0.08);
          _qY.multiply(_qTilt);
          _m.compose(_p.set(x, baseY, z), _qY, _s.set(popScale, popScale, popScale));
          const cIdx = iconCounts[kind];
          iconMeshes[kind].setMatrixAt(cIdx, _m);
          iconCounts[kind] = cIdx + 1;
        }
      }

      lastCount = n;
      holoRing.count = holoCount;
      iconCoffee.count = iconCounts[0];
      iconDuck.count = iconCounts[1];
      iconPatch.count = iconCounts[2];

      if (posDirty && n > 0) {
        pedestal.instanceMatrix.needsUpdate = true;
        padArc.instanceMatrix.needsUpdate = true;
      }
      if (stateDirty && n > 0) stateAttr.needsUpdate = true;
      if (tintDirty && n > 0) tintAttr.needsUpdate = true;
      if (holoCount > 0) {
        holoRing.instanceMatrix.needsUpdate = true;
        if (holoRing.instanceColor) holoRing.instanceColor.needsUpdate = true;
      }
      if (iconCounts[0] > 0) iconCoffee.instanceMatrix.needsUpdate = true;
      if (iconCounts[1] > 0) iconDuck.instanceMatrix.needsUpdate = true;
      if (iconCounts[2] > 0) iconPatch.instanceMatrix.needsUpdate = true;
    },
  };
}
