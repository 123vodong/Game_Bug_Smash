// world/camps.js - 5v5 jungle camp tech-pads with programmer-bug theming (Memory Leak,
// Race Condition, Legacy, Stack Overflow): recessed octagonal tech-pad bases, chamfered
// border rings, sculpted themed accent hardware, and instanced holographic camp-ready /
// respawn progress arcs. 2 draw calls total, zero per-frame allocations.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMPS } from '../../../shared/moba/map.js';
import * as R from '../../../shared/moba/rules.js';
import { S } from './ground.js';
import { makeWorldGlowMaterial } from './util.js';
import { injectWorldFogOfWar } from './vision.js';

const CAMP_RULES = R.CAMPS;
const RAD = { big: 130, medium: 105, small: 85 };
const SIGHT = (R.VISION_RADIUS && R.VISION_RADIUS.champ) || 1150; // sim px; aligned with unified VISION_RADIUS

// Four distinct programmer-bug camp themes mapped symmetrically across Blue & Red jungles
const THEMES = {
  memory_leak: {
    hex: 0x38d8c2,
    secondary: 0x8b68ff,
    rgb: [0.22, 0.78, 0.72],
  },
  stack_overflow: {
    hex: 0xff7f36,
    secondary: 0xe6453a,
    rgb: [0.85, 0.45, 0.18],
  },
  race_condition: {
    hex: 0x39b8ff,
    secondary: 0xffcc3d,
    rgb: [0.22, 0.68, 0.88],
  },
  legacy: {
    hex: 0xcfa04c,
    secondary: 0x6ad47b,
    rgb: [0.76, 0.58, 0.26],
  },
};

function themeKeyFor(camp) {
  const id = String(camp.id || '');
  if (camp.type === 'big') return id.includes('tj_') ? 'memory_leak' : 'stack_overflow';
  if (camp.type === 'medium') return 'race_condition';
  return 'legacy';
}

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

function placeLocal(parts, x, z, ry) {
  for (const g of parts) {
    if (ry) g.rotateY(ry);
    g.translate(x, 0, z);
  }
  return parts;
}

/** Recessed octagonal tech-pad base with chamfered border ring and 8 corner anchor lugs. */
function buildOctagonalPad(cx, cz, r, theme, side) {
  const parts = [];
  const sideMetal = side === 'red' ? 0x52454c : 0x455366;
  const sideDark = side === 'red' ? 0x221c21 : 0x1b232e;
  const octRot = Math.PI / 8;

  // Chamfered octagonal border collar (outer slope -> raised lip -> inner recess wall)
  const collar = lathe([
    [r * 1.08, 0.000],
    [r * 1.03, 0.036],
    [r * 0.96, 0.044],
    [r * 0.90, 0.014],
    [r * 0.88, 0.012],
  ], 8, sideMetal).rotateY(octRot).translate(cx, 0.002, cz);
  parts.push(collar);

  // Recessed dark octagonal anti-static deck
  const deck = taperCyl(r * 0.89, r * 0.90, 0.010, 8, sideDark)
    .rotateY(octRot).translate(cx, 0.007, cz);
  parts.push(deck);

  // Four recessed diagonal circuit conduit strips pointing toward spawn center
  for (let i = 0; i < 4; i++) {
    const a = octRot + i * Math.PI * 0.5;
    const rib = taperPrism(0.055, r * 0.42, 0.042, r * 0.38, 0.010, 0x2c3645)
      .rotateY(a)
      .translate(cx + Math.sin(a) * r * 0.62, 0.013, cz + Math.cos(a) * r * 0.62);
    parts.push(rib);
  }

  // Eight chamfered corner anchor lugs with themed sub-threshold accent inlays
  for (let i = 0; i < 8; i++) {
    const a = octRot + i * (Math.PI * 0.25);
    const lx = cx + Math.sin(a) * r * 0.99;
    const lz = cz + Math.cos(a) * r * 0.99;
    const lug = taperPrism(0.11, 0.085, 0.08, 0.065, 0.056, 0x2f3847)
      .rotateY(a).translate(lx, 0.030, lz);
    const inlayHex = (i & 1) === 0 ? theme.hex : theme.secondary;
    const inlay = taperPrism(0.062, 0.032, 0.056, 0.026, 0.014, inlayHex, 0.62)
      .rotateY(a).translate(lx, 0.060, lz);
    parts.push(lug, inlay);
  }

  return parts;
}

/** Memory Leak camp accent: cracked memory rack + DIMM fins + spilled coolant/memory leak puddles. */
function buildMemoryLeakMarker(x, z, ry, theme) {
  const p = [
    // Tilted breached RAM cabinet
    taperPrism(0.28, 0.24, 0.24, 0.21, 0.46, 0x222a36).rotateZ(0.14).translate(-0.08, 0.22, 0),
    taperPrism(0.26, 0.22, 0.21, 0.18, 0.035, 0x4d5d73).rotateZ(0.14).translate(-0.11, 0.46, 0),
    // Protruding glowing DIMM memory stick fins
    taperPrism(0.024, 0.17, 0.018, 0.15, 0.14, theme.hex, 0.68).rotateZ(-0.22).translate(0.10, 0.30, -0.04),
    taperPrism(0.024, 0.17, 0.018, 0.15, 0.12, theme.secondary, 0.68).rotateZ(-0.34).translate(0.13, 0.20, 0.04),
    // Leaking translucent-look glowing memory puddles pooling onto the pad edge
    taperCyl(0.19, 0.21, 0.014, 8, theme.hex, 0.56).translate(0.18, 0.012, 0.16),
    taperCyl(0.11, 0.13, 0.012, 7, theme.secondary, 0.58).translate(-0.02, 0.012, 0.24),
    // Leaked braided coolant pipe segment
    taperPrism(0.036, 0.26, 0.026, 0.24, 0.026, 0x3b485c).rotateY(0.55).translate(0.10, 0.020, 0.14),
  ];
  return placeLocal(p, x, z, ry);
}

/** Stack Overflow camp accent: cascading teetering stack of chamfered call-frame monoliths + alarm cap. */
function buildStackOverflowMarker(x, z, ry, theme) {
  const p = [
    // Reinforced base frame
    taperPrism(0.32, 0.28, 0.28, 0.24, 0.05, 0x232630).translate(0, 0.025, 0),
  ];
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const y = 0.095 + i * 0.088;
    const ox = Math.sin(i * 1.15) * 0.045;
    const oz = Math.cos(i * 1.35) * 0.032;
    const yaw = (i - 2) * 0.19;
    const bodyHex = (i & 1) === 0 ? 0x2c3240 : 0x3a4254;
    p.push(taperPrism(0.24, 0.20, 0.22, 0.18, 0.072, bodyHex).rotateY(yaw).translate(ox, y, oz));
    // Glowing stack-frame overflow ledger bar on front edge
    const ledHex = i === tiers - 1 ? theme.secondary : theme.hex;
    p.push(taperPrism(0.17, 0.016, 0.16, 0.012, 0.018, ledHex, 0.72).rotateY(yaw).translate(ox, y + 0.01, oz + 0.102));
  }
  // Top warning beacon cap
  p.push(taperCyl(0.032, 0.056, 0.056, 6, theme.secondary, 0.76).translate(0.02, 0.545, 0));
  return placeLocal(p, x, z, ry);
}

/** Race Condition camp accent: twin offset staggered sync-gate pylons + dual-thread timing lights. */
function buildRaceConditionMarker(x, z, ry, theme) {
  const p = [];
  // Thread A & Thread B staggered bollards racing out of sync
  const cfg = [
    { x: -0.16, z: -0.05, h: 0.42, hex: theme.hex, tilt: 0.08 },
    { x: 0.16, z: 0.07, h: 0.36, hex: theme.secondary, tilt: -0.08 },
  ];
  for (const s of cfg) {
    p.push(taperCyl(0.085, 0.105, 0.036, 6, 0x232b38).translate(s.x, 0.018, s.z));
    p.push(taperPrism(0.11, 0.095, 0.085, 0.078, s.h, 0x2f394a).rotateZ(s.tilt).translate(s.x, 0.036 + s.h * 0.5, s.z));
    // Diagonal race chevron emitter bars
    p.push(taperPrism(0.072, 0.016, 0.068, 0.012, 0.034, s.hex, 0.74).rotateZ(s.tilt).translate(s.x, 0.036 + s.h * 0.74, s.z + 0.048));
    p.push(taperPrism(0.072, 0.016, 0.068, 0.012, 0.026, s.hex, 0.62).rotateZ(s.tilt).translate(s.x, 0.036 + s.h * 0.44, s.z + 0.048));
    p.push(taperCyl(0.036, 0.052, 0.026, 6, 0x5c6b82).translate(s.x, 0.048 + s.h, s.z));
  }
  // Crossed thread raceway cables on the floor
  p.push(taperPrism(0.024, 0.38, 0.018, 0.36, 0.018, theme.hex, 0.36).rotateY(0.72).translate(0, 0.012, 0.02));
  p.push(taperPrism(0.024, 0.38, 0.018, 0.36, 0.018, theme.secondary, 0.36).rotateY(-0.72).translate(0, 0.014, 0.02));
  return placeLocal(p, x, z, ry);
}

/** Legacy camp accent: vintage beige CRT monitor + stacked retro AT tower PCs with green phosphor glow. */
function buildLegacyMarker(x, z, ry, theme) {
  const p = [
    // Stacked beige AT towers (slightly crooked with age)
    taperPrism(0.20, 0.28, 0.19, 0.26, 0.28, 0xc7bea0).translate(-0.14, 0.14, 0),
    taperPrism(0.18, 0.26, 0.17, 0.24, 0.22, 0xb5ac8c).rotateY(0.22).translate(-0.12, 0.39, 0.01),
    // Floppy drive slot + amber retro turbo LED
    taperPrism(0.13, 0.014, 0.125, 0.012, 0.018, 0x262b34).translate(-0.14, 0.20, 0.138),
    taperPrism(0.032, 0.014, 0.030, 0.012, 0.014, theme.hex, 0.72).translate(-0.08, 0.14, 0.138),
    // Tapered vintage CRT monitor housing + recessed phosphor screen
    taperPrism(0.26, 0.24, 0.22, 0.15, 0.22, 0xbdb496).rotateY(-0.34).translate(0.15, 0.11, 0.06),
    taperPrism(0.19, 0.014, 0.18, 0.010, 0.14, 0x214a35, 0.56).rotateY(-0.34).translate(0.19, 0.115, 0.165),
    // Retro phosphor prompt cursor line
    taperPrism(0.075, 0.010, 0.072, 0.008, 0.016, theme.secondary, 0.74).rotateY(-0.34).translate(0.17, 0.135, 0.174),
  ];
  return placeLocal(p, x, z, ry);
}

function makeCampDecorMaterial(visionUniforms) {
  return makeWorldGlowMaterial(0.54, 0.34, visionUniforms);
}

function makeHoloRingMaterial(uTime, uLite, visionUniforms, world) {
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
      uLite,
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
      attribute vec3 aAccent;
      varying vec2 vUv;
      varying vec4 vState;
      varying vec3 vAccent;
      varying vec3 vWPos;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vState = aState;
        vAccent = aAccent;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime;
      uniform float uLite;
      uniform sampler2D tVision;
      uniform float uVisionOn;
      uniform vec2 uFowWorld;
      varying vec2 vUv;
      varying vec4 vState;
      varying vec3 vAccent;
      varying vec3 vWPos;

      float sdOctagon(vec2 p) {
        vec2 a = abs(p);
        return max(max(a.x, a.y), (a.x + a.y) * 0.70710678);
      }

      void main() {
        float oct = sdOctagon(vUv);
        if (oct > 1.0) discard;

        float ready = vState.x;
        float progress = clamp(vState.y, 0.0, 1.0);
        float phase = vState.z;
        float tier = clamp(vState.w, 0.25, 1.0);

        // Crisp octagonal Cyber-Server shrine perimeter + inner circuit ring
        float outerBand = smoothstep(0.76, 0.80, oct) * (1.0 - smoothstep(0.88, 0.93, oct));
        float innerHair = smoothstep(0.64, 0.67, oct) * (1.0 - smoothstep(0.70, 0.73, oct));
        float coreRing = smoothstep(0.38, 0.41, oct) * (1.0 - smoothstep(0.44, 0.47, oct));
        float ang = atan(vUv.y, vUv.x);
        float normAng = fract(ang / 6.2831853 + 0.25);
        float ticks = smoothstep(0.68, 0.92, cos(ang * 8.0));

        vec3 col;
        float alpha;

        if (ready > 0.5) {
          float breathe = 0.76 + 0.24 * sin(uTime * 2.2 + phase);
          float scan = smoothstep(0.82, 0.99, cos(ang * 4.0 - uTime * 1.25 + phase));
          float nodePulse = smoothstep(0.70, 0.96, cos(ang * 8.0 - uTime * 2.4 + phase));
          // Expanding Cyber-Server shrine ripple pulse tinted in camp buff accent color (lite-gated)
          float shrineWave = 0.0;
          float innerGlyph = 0.0;
          if (uLite < 0.5) {
            float waveR = fract(uTime * 0.42 + phase * 0.17);
            float waveDist = abs(oct - (0.28 + waveR * 0.54));
            shrineWave = (1.0 - smoothstep(0.015, 0.075, waveDist)) * (1.0 - waveR) * (0.28 + 0.34 * tier);
            innerGlyph = coreRing * (0.35 + 0.65 * smoothstep(0.35, 0.85, cos(ang * 4.0 + uTime * 1.6 + phase))) * tier;
          }
          vec3 readyTint = mix(vAccent, vec3(0.30, 0.86, 0.68), 0.22);
          col = readyTint * (0.68 + 0.22 * scan + 0.16 * nodePulse);
          alpha = (outerBand * (0.44 + 0.18 * ticks + 0.14 * nodePulse) + innerHair * 0.24 + shrineWave + innerGlyph * 0.30) * breathe;
        } else {
          float arcMask = step(normAng, progress);
          float headDist = abs(normAng - progress);
          float headGlow = exp(-pow(max(0.0001, headDist * 26.0), 2.0)) * step(0.01, progress);
          float imminent = smoothstep(0.82, 0.96, progress);
          float warnPulse = 0.72 + 0.28 * sin(uTime * (3.0 + progress * 5.0) + phase);
          float rebootInner = uLite < 0.5
            ? coreRing * (0.14 + 0.22 * smoothstep(0.4, 0.85, cos(ang * 6.0 + uTime * 3.4 + phase))) * progress
            : 0.0;
          vec3 trackCol = vAccent * 0.34;
          vec3 fillCol = mix(mix(vec3(0.84, 0.48, 0.14), vAccent, 0.45), vec3(0.96, 0.84, 0.34), max(progress * 0.65, imminent));
          col = mix(trackCol, fillCol, max(arcMask, headGlow));
          alpha = outerBand * (0.18 + 0.58 * arcMask * warnPulse + 0.28 * headGlow) + innerHair * 0.16 + rebootInner;
        }

        // Fog of War dimming so camp holo-rings never glow at 100% over darkened terrain
        vec2 fowUv = clamp(vWPos.xz / max(uFowWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
        float fowOn = clamp(uVisionOn, 0.0, 1.0);
        float fowVis = mix(1.0, clamp(texture2D(tVision, fowUv).r, 0.0, 1.0), fowOn);
        float fowClear = smoothstep(0.06, 0.92, fowVis);
        col = min(col, vec3(0.84)) * mix(0.22, 1.0, fowClear);
        alpha = clamp(alpha, 0.0, 0.84) * mix(0.40, 1.0, fowClear);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function makeCamps(world, visionUniforms = null, vision = null) {
  if (world && world.id && world.id !== '5v5') return null;

  const parts = [];
  const n = CAMPS.length;
  const themeList = new Array(n);
  const respawnMsArr = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const cp = CAMPS[i];
    const tKey = themeKeyFor(cp);
    const theme = THEMES[tKey];
    themeList[i] = theme;
    const rule = CAMP_RULES[cp.type];
    respawnMsArr[i] = (rule && rule.respawnMs) || 75000;

    const cx = cp.x * S;
    const cz = cp.y * S;
    const padR = (RAD[cp.type] || 90) * S * 1.08;
    parts.push(...buildOctagonalPad(cx, cz, padR, theme, cp.side));

    // Place themed hardware marker(s) cleanly outside the octagonal pad rim
    const decorR = padR * 1.24;
    const baseAng = (cp.side === 'red' ? Math.PI : 0) + i * 1.25;
    const offsets = cp.type === 'big' ? [0, 2.5] : [0];
    for (let j = 0; j < offsets.length; j++) {
      const a = baseAng + offsets[j];
      const mx = cx + Math.cos(a) * decorR;
      const mz = cz + Math.sin(a) * decorR;
      const faceIn = Math.atan2(cx - mx, cz - mz);
      if (tKey === 'memory_leak') parts.push(...buildMemoryLeakMarker(mx, mz, faceIn, theme));
      else if (tKey === 'stack_overflow') parts.push(...buildStackOverflowMarker(mx, mz, faceIn, theme));
      else if (tKey === 'race_condition') parts.push(...buildRaceConditionMarker(mx, mz, faceIn, theme));
      else parts.push(...buildLegacyMarker(mx, mz, faceIn, theme));
    }
  }

  const decorGeo = mergeGeometries(parts, false);
  for (let i = 0; i < parts.length; i++) parts[i].dispose();
  const decorStdMat = makeCampDecorMaterial(visionUniforms);
  const decorLiteMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  injectWorldFogOfWar(decorLiteMat, visionUniforms);
  const decor = new THREE.Mesh(decorGeo, decorStdMat);
  decor.name = 'camp-decor';
  decor.receiveShadow = true;
  decor.castShadow = false;
  decor.frustumCulled = false;
  decor.matrixAutoUpdate = false;
  decor.updateMatrix();
  decor.userData._altMaterials = [decorStdMat, decorLiteMat];

  // Instanced octagonal Cyber-Server shrine & respawn progress rings (1 draw call)
  const uTime = { value: 0 };
  const uLite = { value: 0 };
  const ringGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const stateData = new Float32Array(n * 4);
  const accentData = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const cType = CAMPS[i].type;
    stateData[i * 4] = 1;
    stateData[i * 4 + 1] = 1;
    stateData[i * 4 + 2] = i * 1.37;
    stateData[i * 4 + 3] = cType === 'big' ? 1.0 : cType === 'medium' ? 0.65 : 0.38;
    const rgb = themeList[i].rgb;
    accentData[i * 3] = rgb[0];
    accentData[i * 3 + 1] = rgb[1];
    accentData[i * 3 + 2] = rgb[2];
  }
  const stateAttr = new THREE.InstancedBufferAttribute(stateData, 4);
  stateAttr.setUsage(THREE.DynamicDrawUsage);
  ringGeo.setAttribute('aState', stateAttr);
  ringGeo.setAttribute('aAccent', new THREE.InstancedBufferAttribute(accentData, 3));

  const ring = new THREE.InstancedMesh(ringGeo, makeHoloRingMaterial(uTime, uLite, visionUniforms, world), n);
  ring.name = 'camp-respawn';
  ring.frustumCulled = false;

  // Pre-allocated state & transform objects (zero per-frame allocations)
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const cp = CAMPS[i];
    const r = (RAD[cp.type] || 90) * S * 1.10;
    _m.compose(_p.set(cp.x * S, 0.048, cp.y * S), _q, _s.set(r, 1, r));
    ring.setMatrixAt(i, _m);
  }
  ring.instanceMatrix.needsUpdate = true;
  ring.matrixAutoUpdate = false;
  ring.updateMatrix();

  const down = new Uint8Array(n);
  const downAt = new Float64Array(n);
  const live = new Set();

  // Reusable iteration callbacks to avoid per-frame closure allocations
  let _seenCampX = 0;
  let _seenCampY = 0;
  let _seenTeam = '';
  let _seenResult = false;
  const collectLiveUnit = (u) => {
    if (u.campId && u.alive !== false) live.add(u.campId);
  };
  const checkTeammateSight = (ch) => {
    if (!_seenResult && ch.team === _seenTeam && !ch.dead) {
      if (Math.hypot(ch.x - _seenCampX, ch.y - _seenCampY) < SIGHT) _seenResult = true;
    }
  };

  const group = new THREE.Group();
  group.name = 'camps';
  group.add(decor, ring);

  let curHasShadow = true;
  const setLite = (lt) => {
    const isLite = !!lt;
    uLite.value = isLite ? 1 : 0;
    decor.material = isLite ? decorLiteMat : decorStdMat;
    decor.castShadow = false;
    decor.receiveShadow = !isLite && curHasShadow;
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
    update(ctx, localId) {
      const st = ctx && ctx.state;
      if (!st || !st.units) return;
      const t = ctx.t || 0;
      const now = ctx.srvNow || (t * 1000);
      uTime.value = t;

      live.clear();
      st.units.forEach(collectLiveUnit);

      const me = st.champions && st.champions.get && st.champions.get(localId);
      _seenTeam = me ? me.team : '';

      let dirty = false;
      for (let i = 0; i < n; i++) {
        const cp = CAMPS[i];
        if (live.has(cp.id)) {
          if (down[i] !== 0) {
            down[i] = 0;
            downAt[i] = 0;
          }
        } else if (!down[i] && _seenTeam) {
          let campSeen = false;
          if (vision && vision.isEnabled && vision.isEnabled()) {
            campSeen = vision.isVisible(cp.x, cp.y, 0.25);
          } else if (st.champions && st.champions.forEach) {
            _seenCampX = cp.x;
            _seenCampY = cp.y;
            _seenResult = false;
            st.champions.forEach(checkTeammateSight);
            campSeen = _seenResult;
          }
          if (campSeen) {
            down[i] = 1;
            downAt[i] = now;
          }
        }

        const isReady = down[i] ? 0 : 1;
        let prog = 1;
        if (!isReady) {
          const elapsed = Math.max(0, now - downAt[i]);
          prog = Math.min(0.99, elapsed / respawnMsArr[i]);
        }

        const idx = i * 4;
        if (stateData[idx] !== isReady || Math.abs(stateData[idx + 1] - prog) > 0.002) {
          stateData[idx] = isReady;
          stateData[idx + 1] = prog;
          dirty = true;
        }
      }
      if (dirty) stateAttr.needsUpdate = true;
    },
  };
}
