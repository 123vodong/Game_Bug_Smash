// world/lights.js - 3-point Cyber-Office lighting rig, texel-snapped key shadows, atmospheric fog, and pooled data-dust motes.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { SHADOW_SIZE } from '../core/Quality.js';

const SHADOW_HALF = 16.5;
const FOG_COLOR = 0x0d151d;
const FOG_DENSITY_5V5 = 0.0042;
const FOG_DENSITY_STORY = 0.0028;
const MOTE_COUNT = 96;
const MOTE_SPAN = 28.0;
const MOTE_HEIGHT = 4.2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createAmbientMotes() {
  const rnd = mulberry32(0x5b0a31c9);
  const positions = new Float32Array(MOTE_COUNT * 3);
  const colors = new Float32Array(MOTE_COUNT * 3);
  const phases = new Float32Array(MOTE_COUNT);
  const sizes = new Float32Array(MOTE_COUNT);

  const palette = [
    new THREE.Color(0x5ec8ff), // cool data cyan
    new THREE.Color(0xdbeeff), // fluorescent ivory dust
    new THREE.Color(0x5ee3b0), // subtle terminal teal
  ];

  for (let i = 0; i < MOTE_COUNT; i++) {
    positions[i * 3] = (rnd() - 0.5) * MOTE_SPAN;
    positions[i * 3 + 1] = 0.35 + rnd() * MOTE_HEIGHT;
    positions[i * 3 + 2] = (rnd() - 0.5) * MOTE_SPAN;

    const c = palette[i % palette.length];
    const lum = 0.42 + rnd() * 0.14; // strictly below 0.90 linear ceiling (zero bloom)
    colors[i * 3] = c.r * lum;
    colors[i * 3 + 1] = c.g * lum;
    colors[i * 3 + 2] = c.b * lum;

    phases[i] = rnd() * Math.PI * 2;
    sizes[i] = 1.6 + rnd() * 1.8;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const uniforms = {
    uTime: { value: 0.0 },
    uFocus: { value: new THREE.Vector2(30.0, 30.0) },
    uSpan: { value: MOTE_SPAN },
    uHeight: { value: MOTE_HEIGHT },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
    vertexShader: /* glsl */ `
      precision highp float;
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform vec2 uFocus;
      uniform float uSpan;
      uniform float uHeight;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = color;
        float halfSpan = uSpan * 0.5;
        vec3 basePos = position;
        float driftX = sin(uTime * 0.35 + aPhase) * 0.45;
        float driftZ = cos(uTime * 0.28 + aPhase * 1.3) * 0.45;
        float relX = mod(basePos.x + driftX - uFocus.x + halfSpan, uSpan) - halfSpan;
        float relZ = mod(basePos.z + driftZ - uFocus.y + halfSpan, uSpan) - halfSpan;
        float yWrap = 0.35 + mod(basePos.y - 0.35 + uTime * 0.14 + aPhase * 0.2, uHeight);
        vec3 worldPos = vec3(uFocus.x + relX, yWrap, uFocus.y + relZ);

        float edgeFade = (1.0 - smoothstep(halfSpan * 0.65, halfSpan, abs(relX)))
                       * (1.0 - smoothstep(halfSpan * 0.65, halfSpan, abs(relZ)));
        float heightFade = smoothstep(0.35, 0.9, yWrap) * (1.0 - smoothstep(uHeight - 0.3, uHeight + 0.35, yWrap));
        float twinkle = 0.65 + 0.35 * sin(uTime * 1.6 + aPhase * 2.1);
        vAlpha = 0.34 * edgeFade * heightFade * twinkle;

        vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
        gl_PointSize = clamp(aSize * (42.0 / max(1.0, -mvPosition.z)), 1.5, 4.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float r2 = dot(p, p);
        if (r2 > 0.25) discard;
        float soft = smoothstep(0.25, 0.02, r2);
        gl_FragColor = vec4(vColor, soft * vAlpha);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'ambient-data-motes';
  points.frustumCulled = false;
  points.renderOrder = 2;
  return { points, geo, mat, uniforms };
}

function resolveShadowSize(shadowOpt) {
  if (typeof shadowOpt === 'number' && Number.isFinite(shadowOpt)) {
    return shadowOpt > 0 ? Math.round(shadowOpt) : 0;
  }
  if (shadowOpt && SHADOW_SIZE[shadowOpt] != null) return SHADOW_SIZE[shadowOpt];
  return 0;
}

function shadowRadiusFor(size) {
  if (size >= 2048) return 2.5;
  if (size >= 1024) return 1.5;
  return 1.0;
}

export function makeLights(scene, opts = {}) {
  const initQ = opts && opts.quality ? opts.quality : null;
  const initSize = initQ && initQ.shadow !== undefined
    ? resolveShadowSize(initQ.shadow)
    : (SHADOW_SIZE.medium || 1024);

  // Layer 1: Warm-cool split hemisphere bounce (zero muddy AmbientLight)
  const hemi = new THREE.HemisphereLight(0xc8e4ff, 0x1c2530, 0.85);

  // Layer 2: Warm golden-ivory key directional sun with tight texel-snapped frustum
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.45);
  sun.castShadow = initSize > 0;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.028;
  sun.shadow.radius = shadowRadiusFor(initSize);
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_HALF,
    right: SHADOW_HALF,
    top: SHADOW_HALF,
    bottom: -SHADOW_HALF,
    near: 2.0,
    far: 54.0,
  });
  sun.shadow.camera.updateProjectionMatrix();
  const mapDim = initSize > 0 ? initSize : (SHADOW_SIZE.low || 512);
  sun.shadow.mapSize.set(mapDim, mapDim);

  // Layer 3: Cool cyan-slate rim fill opposite key (non-shadow-casting, zero PointLights)
  const rim = new THREE.DirectionalLight(0x7ec8f2, 0.55);
  rim.castShadow = false;

  const sunOffset = new THREE.Vector3(-10.5, 19.0, 7.5);
  const rimOffset = new THREE.Vector3(11.5, 9.5, -8.5);

  // Precomputed orthonormal basis of key sun direction for zero-allocation light-space texel snapping
  const lightFwd = sunOffset.clone().negate().normalize();
  const lightRight = new THREE.Vector3().crossVectors(lightFwd, new THREE.Vector3(0, 1, 0)).normalize();
  const lightUp = new THREE.Vector3().crossVectors(lightRight, lightFwd).normalize();

  scene.add(hemi, sun, sun.target, rim, rim.target);

  // Atmospheric depth separation via FogExp2 and deep cyber-slate horizon
  const fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY_5V5);
  scene.fog = fog;
  if (scene.background && scene.background.isColor) scene.background.setHex(FOG_COLOR);
  else scene.background = new THREE.Color(FOG_COLOR);

  // Pooled ambient floating data-dust cloud (1 draw call on high/med, disabled on low/lite)
  const motesObj = createAmbientMotes();
  scene.add(motesObj.points);

  let lastX = 30.0;
  let lastZ = 30.0;
  let baseFogDensity = FOG_DENSITY_5V5;
  let biomeFogScale = 1.0;
  let elapsed = 0.0;

  const follow = (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    lastX = x;
    lastZ = z;

    let tx = x;
    let ty = 0.0;
    let tz = z;

    const mapSize = sun.shadow.mapSize.x;
    if (sun.castShadow && mapSize > 0) {
      const texel = (2.0 * SHADOW_HALF) / mapSize;
      const u = x * lightRight.x + z * lightRight.z;
      const v = x * lightUp.x + z * lightUp.z;
      const w = x * lightFwd.x + z * lightFwd.z;
      const su = Math.round(u / texel) * texel;
      const sv = Math.round(v / texel) * texel;
      tx = su * lightRight.x + sv * lightUp.x + w * lightFwd.x;
      ty = su * lightRight.y + sv * lightUp.y + w * lightFwd.y;
      tz = su * lightRight.z + sv * lightUp.z + w * lightFwd.z;
    }

    sun.target.position.set(tx, ty, tz);
    sun.position.set(tx + sunOffset.x, ty + sunOffset.y, tz + sunOffset.z);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();

    if (rim.visible) {
      rim.target.position.set(x, 0.0, z);
      rim.position.set(x + rimOffset.x, rimOffset.y, z + rimOffset.z);
      rim.target.updateMatrixWorld();
      rim.updateMatrixWorld();
    }

    if (motesObj.points.visible) {
      motesObj.uniforms.uFocus.value.set(x, z);
    }
  };

  const setQuality = (settings) => {
    if (!settings) return;
    const size = resolveShadowSize(settings.shadow);
    const isLite = !!(settings.lite || settings.ibl === false || settings.lodMode === 'low');
    const hasIbl = !isLite && !!(scene.environment || settings.ibl);

    const prevRimVisible = rim.visible;
    const prevMotesVisible = motesObj.points.visible;

    hemi.intensity = hasIbl ? 0.85 : 1.35;
    sun.intensity = isLite ? 2.25 : 2.45;
    rim.visible = !isLite;
    rim.intensity = isLite ? 0.0 : 0.55;

    sun.castShadow = size > 0;
    sun.shadow.radius = shadowRadiusFor(size);

    let resized = false;
    if (size > 0 && sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
      resized = true;
    } else if (size === 0 && sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }

    baseFogDensity = settings.fogDensity != null ? settings.fogDensity : (isLite ? 0.0038 : FOG_DENSITY_5V5);
    fog.density = baseFogDensity * biomeFogScale;

    motesObj.points.visible = !isLite && settings.ambientMotes !== false;

    if (resized || (rim.visible && !prevRimVisible) || (motesObj.points.visible && !prevMotesVisible)) {
      follow(lastX, lastZ);
    }
  };

  const setBiome = (world) => {
    const isCompactStory = !!(world && world.id && world.id !== '5v5');
    biomeFogScale = isCompactStory ? (FOG_DENSITY_STORY / FOG_DENSITY_5V5) : 1.0;
    fog.density = baseFogDensity * biomeFogScale;
  };

  const update = (dt, t) => {
    if (!motesObj.points.visible) return;
    if (t != null && Number.isFinite(t)) elapsed = t;
    else if (dt != null && Number.isFinite(dt)) elapsed += dt;
    motesObj.uniforms.uTime.value = elapsed;
  };

  const dispose = () => {
    scene.remove(hemi, sun, sun.target, rim, rim.target, motesObj.points);
    if (scene.fog === fog) scene.fog = null;
    if (sun.shadow) {
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
      if (typeof sun.shadow.dispose === 'function') sun.shadow.dispose();
    }
    motesObj.geo.dispose();
    motesObj.mat.dispose();
  };

  if (initQ) setQuality(initQ);

  return {
    sun,
    hemi,
    rim,
    motes: motesObj.points,
    follow,
    setQuality,
    setBiome,
    update,
    dispose,
  };
}
