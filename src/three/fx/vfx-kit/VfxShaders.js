/**
 * NaN-safe, HDR-controlled stylized VFX ShaderMaterials with WebGL2 DepthTexture
 * soft particles & glowing scene-intersection contact rims (Three.js r160).
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';

export const RELATION_NEUTRAL = -1;
export const RELATION_ALLY = 0;
export const RELATION_ENEMY = 1;
export const RELATION_SELF = 2;

export function normalizeTeamRelation(val) {
  if (val === undefined || val === null || val === '') return RELATION_NEUTRAL;
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val < 0) return RELATION_NEUTRAL;
    if (val < 0.5) return RELATION_ALLY;
    if (val < 1.5) return RELATION_ENEMY;
    return RELATION_SELF;
  }
  const s = String(val).toLowerCase();
  if (s === 'ally' || s === 'friendly' || s === 'team') return RELATION_ALLY;
  if (s === 'enemy' || s === 'hostile' || s === 'foe') return RELATION_ENEMY;
  if (s === 'self' || s === 'local' || s === 'player') return RELATION_SELF;
  return RELATION_NEUTRAL;
}

export function isColorblindActive() {
  return typeof document !== 'undefined'
    && !!(document.body && document.body.classList.contains('bs-colorblind'));
}

export function makeTeamUniforms(opts) {
  const rel = opts ? normalizeTeamRelation(opts.teamRelation !== undefined ? opts.teamRelation : opts.relation) : RELATION_NEUTRAL;
  return {
    uTeamRelation: { value: rel },
    uColorblind: { value: isColorblindActive() ? 1.0 : 0.0 },
  };
}

export const TEAM_RELATION_GLSL = /* glsl */ `
  uniform float uTeamRelation;
  uniform float uColorblind;

  vec3 getTeamBezelColor(float rel, float cb) {
    if (rel > 0.5 && rel < 1.5) {
      // Enemy danger bezel: crimson #ff2e4c (standard) or vivid amber #ffaa00 (colorblind)
      return mix(vec3(1.0, 0.180, 0.298), vec3(1.0, 0.667, 0.0), step(0.5, cb));
    }
    if (rel >= 1.5) {
      // Self bezel: bright cyan-mint #3ef0d8 (standard) or sky #56ccff (colorblind)
      return mix(vec3(0.243, 0.941, 0.847), vec3(0.337, 0.800, 1.0), step(0.5, cb));
    }
    // Ally bezel: muted cyan/teal #28c4d4 (standard) or soft blue #48b4ff (colorblind)
    return mix(vec3(0.157, 0.769, 0.831), vec3(0.282, 0.706, 1.0), step(0.5, cb));
  }
`;

export const SOFT_CLAMP_HDR_GLSL = /* glsl */ `
  // Smooth Reinhard-knee HDR clamp keeping fragment luminance <= maxLum (default 2.15)
  // so 5+ overlapping additive VFX never whiteout into an opaque screen glare.
  vec3 softClampHdr(vec3 c, float maxLum) {
    vec3 safe = max(c, vec3(0.0));
    float peak = max(safe.r, max(safe.g, safe.b));
    float lum = dot(safe, vec3(0.2126, 0.7152, 0.0722));
    float metric = max(lum, peak * 0.85);
    float knee = maxLum * 0.70;
    if (metric <= knee) return safe;
    float over = metric - knee;
    float span = max(0.0001, maxLum - knee);
    float compressed = knee + span * (over / (over + span));
    return safe * (compressed / max(0.0001, metric));
  }
`;

export const DEPTH_FADE_GLSL = /* glsl */ `
  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uHasDepth;

  float linearizeSceneDepth(float z) {
    float ndc = z * 2.0 - 1.0;
    return (2.0 * uCameraNear * uCameraFar) /
           max(0.0001, uCameraFar + uCameraNear - ndc * (uCameraFar - uCameraNear));
  }

  float getSceneDepthDiff() {
    if (uHasDepth < 0.5) return 99.0;
    vec2 suv = clamp(gl_FragCoord.xy / max(uResolution, vec2(1.0)), vec2(0.0), vec2(1.0));
    float rawScene = texture2D(tDepth, suv).r;
    float sceneZ = linearizeSceneDepth(rawScene);
    float fragZ = linearizeSceneDepth(gl_FragCoord.z);
    return max(0.0, sceneZ - fragZ);
  }
`;

export function makeDepthUniforms(depthShared) {
  if (depthShared) {
    return {
      tDepth: depthShared.tDepth,
      uResolution: depthShared.uResolution,
      uCameraNear: depthShared.uCameraNear,
      uCameraFar: depthShared.uCameraFar,
      uHasDepth: depthShared.uHasDepth,
    };
  }
  return {
    tDepth: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uCameraNear: { value: 0.1 },
    uCameraFar: { value: 160.0 },
    uHasDepth: { value: 0.0 },
  };
}

/**
 * Polar-twisted stylized ground vortex / shockwave disc with 2-phase curl flowmap advection
 * and hot dissolve rim. Pair with createPolarRingGeometry() or createSingularityDiscGeometry().
 */
export function createGroundVortexMaterial(
  noiseTex,
  {
    flowTex = null,
    colorOuter = '#064a5e',
    colorMid = '#16c892',
    colorInner = '#d8ea54',
    colorHot = '#f6ffe4',
    swirlTwist = 2.6,
    spinSpeed = 1.6,
    radialSpeed = 0.45,
    flowStrength = 0.14,
    noiseScaleU = 3.0,
    noiseScaleV = 1.8,
    innerFade = 0.08,
    outerFade = 0.96,
    serration = 0.22,
    hdrBoost = 1.25,
    additive = false,
    teamRelation = undefined,
    relation = undefined,
  } = {},
) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      ...makeTeamUniforms({ teamRelation, relation }),
      uNoise: { value: noiseTex },
      uFlow: { value: flowTex || noiseTex },
      uUseFlow: { value: flowTex ? 1.0 : 0.0 },
      uFlowStrength: { value: flowStrength },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uDissolve: { value: 0 },
      uSwirlTwist: { value: swirlTwist },
      uSpinSpeed: { value: spinSpeed },
      uRadialSpeed: { value: radialSpeed },
      uScaleUV: { value: new THREE.Vector2(noiseScaleU, noiseScaleV) },
      uFades: { value: new THREE.Vector2(innerFade, outerFade) },
      uSerration: { value: serration },
      uHdrBoost: { value: hdrBoost },
      uColorOuter: { value: new THREE.Color(colorOuter) },
      uColorMid: { value: new THREE.Color(colorMid) },
      uColorInner: { value: new THREE.Color(colorInner) },
      uColorHot: { value: new THREE.Color(colorHot) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${TEAM_RELATION_GLSL}
      ${SOFT_CLAMP_HDR_GLSL}
      uniform sampler2D uNoise;
      uniform sampler2D uFlow;
      uniform float uUseFlow;
      uniform float uFlowStrength;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uDissolve;
      uniform float uSwirlTwist;
      uniform float uSpinSpeed;
      uniform float uRadialSpeed;
      uniform vec2 uScaleUV;
      uniform vec2 uFades;
      uniform float uSerration;
      uniform float uHdrBoost;
      uniform vec3 uColorOuter;
      uniform vec3 uColorMid;
      uniform vec3 uColorInner;
      uniform vec3 uColorHot;
      varying vec2 vUv;

      void main() {
        if (uOpacity <= 0.001) discard;
        float angle = vUv.x;
        float rad = clamp(vUv.y, 0.0, 1.0);

        float twist = pow(max(0.0001, 1.0 - rad), 1.35) * uSwirlTwist;
        vec2 baseUV = vec2(angle * uScaleUV.x + twist - uTime * uSpinSpeed, rad * uScaleUV.y + uTime * uRadialSpeed);

        vec4 n1;
        if (uUseFlow > 0.5) {
          vec2 flowVec = (texture2D(uFlow, vec2(angle * 2.0, rad * 1.5)).rg * 2.0 - 1.0) * uFlowStrength;
          float fTime = uTime * 0.65;
          float p0 = fract(fTime);
          float p1 = fract(fTime + 0.5);
          float blend = abs(p0 * 2.0 - 1.0);
          n1 = mix(texture2D(uNoise, baseUV + flowVec * p0), texture2D(uNoise, baseUV + flowVec * p1), blend);
        } else {
          n1 = texture2D(uNoise, baseUV);
        }

        vec2 warpUV = vec2(
          angle * (uScaleUV.x * 1.5) + twist * 1.3 - uTime * (uSpinSpeed * 1.25) + (n1.r - 0.5) * 0.24,
          rad * (uScaleUV.y * 1.35) - uTime * (uRadialSpeed * 0.6) + (n1.g - 0.5) * 0.16
        );
        vec4 n2 = texture2D(uNoise, warpUV);

        float rDist = rad + (n2.g - 0.45) * uSerration + (n1.b - 0.4) * (uSerration * 0.65);
        float radialMask = smoothstep(uFades.x, uFades.x + 0.14, rDist) *
                           (1.0 - smoothstep(uFades.y - 0.18, uFades.y, rDist));

        float energy = clamp(n1.r * 0.42 + n2.g * 0.36 + n1.b * 0.32, 0.0, 1.0) * radialMask;
        float mask = smoothstep(uDissolve, uDissolve + 0.16, energy);
        float erodeEdge = smoothstep(uDissolve, uDissolve + 0.04, energy) *
                          (1.0 - smoothstep(uDissolve + 0.04, uDissolve + 0.16, energy));

        vec3 col = mix(uColorOuter, uColorMid, smoothstep(0.14, 0.48, energy));
        col = mix(col, uColorInner, smoothstep(0.48, 0.78, energy));
        col = mix(col, uColorHot * uHdrBoost, smoothstep(0.78, 0.96, energy));
        col += uColorHot * erodeEdge * uHdrBoost * 0.85;

        float teamAlphaMul = 1.0;
        if (uTeamRelation >= -0.5) {
          float isAlly = step(uTeamRelation, 0.5);
          float isEnemy = step(0.5, uTeamRelation) * step(uTeamRelation, 1.5);
          vec3 bezelCol = getTeamBezelColor(uTeamRelation, uColorblind);
          float outerBezel = (1.0 - smoothstep(0.025, 0.065, abs(rad - (uFades.y - 0.04)))) * (1.0 - smoothstep(0.75, 0.98, uDissolve));
          col = mix(col, bezelCol * (isEnemy > 0.5 ? 1.32 : 1.02), outerBezel * (isEnemy > 0.5 ? 0.92 : 0.78));
          mask = max(mask, outerBezel * (isEnemy > 0.5 ? 0.95 : 0.68));
          teamAlphaMul = mix(1.0, 0.58, isAlly * (1.0 - outerBezel));
        }

        col = softClampHdr(col, 2.15);
        float alpha = clamp(mask * uOpacity * teamAlphaMul, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Calligraphic sweeping ribbon shader for melee slashes, weapon trails, lightning, and energy arcs.
 */
export function createEnergyRibbonMaterial(
  noiseTex,
  {
    depthShared = null,
    softRange = 0.22,
    colorOuter = '#0a5e78',
    colorMid = '#22e4c8',
    colorHot = '#f4ffea',
    scrollSpeed = 2.4,
    hdrBoost = 1.45,
    additive = true,
    teamRelation = undefined,
    relation = undefined,
  } = {},
) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      ...makeDepthUniforms(depthShared),
      ...makeTeamUniforms({ teamRelation, relation }),
      uNoise: { value: noiseTex },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uDissolve: { value: 0 },
      uSoftRange: { value: softRange },
      uScrollSpeed: { value: scrollSpeed },
      uHdrBoost: { value: hdrBoost },
      uColorOuter: { value: new THREE.Color(colorOuter) },
      uColorMid: { value: new THREE.Color(colorMid) },
      uColorHot: { value: new THREE.Color(colorHot) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vWorldY;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldY = wp.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${DEPTH_FADE_GLSL}
      ${TEAM_RELATION_GLSL}
      ${SOFT_CLAMP_HDR_GLSL}
      uniform sampler2D uNoise;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uDissolve;
      uniform float uSoftRange;
      uniform float uScrollSpeed;
      uniform float uHdrBoost;
      uniform vec3 uColorOuter;
      uniform vec3 uColorMid;
      uniform vec3 uColorHot;
      varying vec2 vUv;
      varying float vWorldY;

      void main() {
        if (uOpacity <= 0.001) discard;
        vec2 uv1 = vec2(vUv.x * 2.2 - uTime * uScrollSpeed, vUv.y * 1.15);
        vec4 n = texture2D(uNoise, uv1);

        float endFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));
        float crossCenter = 1.0 - abs(vUv.y * 2.0 - 1.0);
        float coreBand = pow(max(0.0001, crossCenter), 1.65);

        float energy = clamp((coreBand * 0.72 + n.g * 0.35 + n.b * 0.25) * endFade, 0.0, 1.0);
        float mask = smoothstep(uDissolve, uDissolve + 0.18, energy);

        // Smooth depth-soft edge fade when WebGL2 DepthTexture is active; analytic ground/edge feather fallback otherwise
        float analyticFeather = smoothstep(0.0, 0.16, crossCenter) * smoothstep(-0.52, -0.32, vWorldY);
        float edgeSoft = uHasDepth > 0.5
          ? (0.18 + 0.82 * smoothstep(0.0, max(0.01, uSoftRange), getSceneDepthDiff())) * smoothstep(0.0, 0.10, crossCenter)
          : analyticFeather;

        vec3 col = mix(uColorOuter, uColorMid, smoothstep(0.18, 0.56, energy));
        col = mix(col, uColorHot * uHdrBoost, smoothstep(0.56, 0.88, energy));

        float teamAlphaMul = 1.0;
        if (uTeamRelation >= -0.5) {
          float isAlly = step(uTeamRelation, 0.5);
          float isEnemy = step(0.5, uTeamRelation) * step(uTeamRelation, 1.5);
          vec3 bezelCol = getTeamBezelColor(uTeamRelation, uColorblind);
          float outerEdge = (1.0 - smoothstep(0.12, 0.42, crossCenter)) * endFade;
          col = mix(col, bezelCol * (isEnemy > 0.5 ? 1.28 : 1.0), outerEdge * 0.55);
          teamAlphaMul = mix(1.0, 0.78, isAlly);
        }

        col = softClampHdr(col, 2.15);
        float alpha = clamp(mask * edgeSoft * uOpacity * teamAlphaMul, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Depth-softened translucent forcefield / shield / barrier dome with glowing floor contact rim.
 */
export function createEnergyDomeMaterial(
  noiseTex,
  {
    depthShared = null,
    colorBase = '#0b4a68',
    colorRim = '#24e8d4',
    colorHot = '#f0fff8',
    fresnelPower = 2.4,
    contactWidth = 0.65,
    hdrBoost = 1.5,
    teamRelation = undefined,
    relation = undefined,
  } = {},
) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      ...makeDepthUniforms(depthShared),
      ...makeTeamUniforms({ teamRelation, relation }),
      uNoise: { value: noiseTex },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uDissolve: { value: 0 },
      uFresnelPower: { value: fresnelPower },
      uContactWidth: { value: contactWidth },
      uHdrBoost: { value: hdrBoost },
      uColorBase: { value: new THREE.Color(colorBase) },
      uColorRim: { value: new THREE.Color(colorRim) },
      uColorHot: { value: new THREE.Color(colorHot) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-5));
        vViewDir = normalize(cameraPosition - wp.xyz + vec3(1e-5));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${DEPTH_FADE_GLSL}
      ${TEAM_RELATION_GLSL}
      ${SOFT_CLAMP_HDR_GLSL}
      uniform sampler2D uNoise;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uDissolve;
      uniform float uFresnelPower;
      uniform float uContactWidth;
      uniform float uHdrBoost;
      uniform vec3 uColorBase;
      uniform vec3 uColorRim;
      uniform vec3 uColorHot;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        if (uOpacity <= 0.001) discard;
        vec3 nW = normalize(vNormalW + vec3(1e-5));
        vec3 vD = normalize(vViewDir + vec3(1e-5));
        float ndotv = clamp(abs(dot(nW, vD)), 0.0, 1.0);
        float fresnel = pow(max(0.0001, 1.0 - ndotv), max(0.1, uFresnelPower));

        vec4 n1 = texture2D(uNoise, vec2(vUv.x * 3.0 - uTime * 0.25, vUv.y * 2.0 + uTime * 0.18));
        float caustics = smoothstep(0.45, 0.92, n1.a);

        float erodeMask = smoothstep(uDissolve, uDissolve + 0.18, clamp(n1.r * 0.7 + fresnel * 0.45, 0.0, 1.0));
        float erodeEdge = smoothstep(uDissolve, uDissolve + 0.05, n1.r) *
                          (1.0 - smoothstep(uDissolve + 0.05, uDissolve + 0.18, n1.r)) *
                          step(0.01, uDissolve);

        float depthDiff = getSceneDepthDiff();
        float contactRim = (1.0 - smoothstep(0.0, max(0.01, uContactWidth), depthDiff)) * step(0.5, uHasDepth);
        float baseRim = (1.0 - smoothstep(0.0, 0.12, vUv.y)) * 0.55;
        float seam = max(contactRim, baseRim);

        vec3 col = mix(uColorBase, uColorRim * 1.25, clamp(fresnel + caustics * 0.45, 0.0, 1.0));
        col += uColorHot * (seam * 1.35 + fresnel * caustics * 0.65 + erodeEdge * 0.9) * uHdrBoost;

        float teamAlphaMul = 1.0;
        if (uTeamRelation >= -0.5) {
          float isAlly = step(uTeamRelation, 0.5);
          float isEnemy = step(0.5, uTeamRelation) * step(uTeamRelation, 1.5);
          vec3 bezelCol = getTeamBezelColor(uTeamRelation, uColorblind);
          float rimMask = clamp(max(seam, fresnel * 0.75), 0.0, 1.0);
          col = mix(col, bezelCol * (isEnemy > 0.5 ? 1.35 : 1.02), rimMask * (isEnemy > 0.5 ? 0.75 : 0.55));
          teamAlphaMul = mix(1.0, 0.62, isAlly * (1.0 - rimMask));
        }

        col = softClampHdr(col, 2.15);
        float alpha = clamp((0.18 + fresnel * 0.68 + caustics * 0.22 + seam * 0.7) * erodeMask * uOpacity * teamAlphaMul, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Depth-softened painterly cel-smoke material. Eliminates hard floor/wall plane clipping.
 */
export function createSoftSmokeMaterial(
  smokeTex,
  {
    depthShared = null,
    colorShadow = '#1a2030',
    colorLit = '#6b7e98',
    softRange = 0.85,
  } = {},
) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: {
      ...makeDepthUniforms(depthShared),
      uSmoke: { value: smokeTex },
      uOpacity: { value: 1 },
      uDissolve: { value: 0 },
      uSoftRange: { value: softRange },
      uColorShadow: { value: new THREE.Color(colorShadow) },
      uColorLit: { value: new THREE.Color(colorLit) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vWorldY;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldY = wp.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${DEPTH_FADE_GLSL}
      ${SOFT_CLAMP_HDR_GLSL}
      uniform sampler2D uSmoke;
      uniform float uOpacity;
      uniform float uDissolve;
      uniform float uSoftRange;
      uniform vec3 uColorShadow;
      uniform vec3 uColorLit;
      varying vec2 vUv;
      varying float vWorldY;

      void main() {
        if (uOpacity <= 0.001) discard;
        vec4 s = texture2D(uSmoke, vUv);
        float shape = smoothstep(uDissolve, uDissolve + 0.24, s.a);
        float edgeFeather = 1.0 - smoothstep(0.68, 0.98, length((vUv - 0.5) * 2.0));
        // WebGL2 depth-soft intersection fade when depth pre-pass is active; smooth ground-feather fallback when off
        float groundFallback = smoothstep(-0.36, 0.22, vWorldY) * (0.35 + 0.65 * edgeFeather);
        float softFade = uHasDepth > 0.5
          ? smoothstep(0.0, max(0.01, uSoftRange), getSceneDepthDiff()) * (0.55 + 0.45 * edgeFeather)
          : groundFallback;
        float alpha = clamp(shape * softFade * uOpacity, 0.0, 1.0);
        if (alpha < 0.01) discard;
        vec3 col = softClampHdr(mix(uColorShadow, uColorLit, smoothstep(0.22, 0.78, s.r)), 2.15);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Texture-free procedural SDF emitter sigil / targeting reticle quad shader (6 styles).
 * Styles: 0=Hex, 1=Astrolabe, 2=Interlocking Star, 3=Waveform, 4=Void Corona, 5=Cyber 90deg.
 */
export function createSdfSigilMaterial({
  style = 0,
  coreColor = '#fff6dc',
  primaryColor = '#24e8d0',
  secondaryColor = '#6898ff',
  spinDir = 1.0,
  teamRelation = undefined,
  relation = undefined,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      ...makeTeamUniforms({ teamRelation, relation }),
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uStyle: { value: style },
      uSpinDir: { value: spinDir },
      uCoreColor: { value: new THREE.Color(coreColor) },
      uPrimaryColor: { value: new THREE.Color(primaryColor) },
      uSecondaryColor: { value: new THREE.Color(secondaryColor) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${TEAM_RELATION_GLSL}
      ${SOFT_CLAMP_HDR_GLSL}
      uniform float uTime;
      uniform float uIntensity;
      uniform float uStyle;
      uniform float uSpinDir;
      uniform vec3 uCoreColor;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      varying vec2 vUv;

      float safeAtan(float y, float x) {
        return (abs(x) + abs(y) > 1e-4) ? atan(y, x) : 0.0;
      }

      float sdPolygon(vec2 p, float r, float n) {
        float a = safeAtan(p.y, p.x);
        float seg = 6.2831853 / max(1.0, n);
        return cos(floor(0.5 + a / seg) * seg - a) * length(p) - r;
      }

      float glowLine(float d, float sharp) {
        float x = d * sharp;
        return exp(-(x * x));
      }

      void main() {
        if (uIntensity <= 0.001) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.02) discard;

        float a0 = safeAtan(p.y, p.x);
        float rot1 = uTime * 2.0 * uSpinDir;
        float rot2 = -uTime * 2.9 * uSpinDir;
        vec2 p1 = vec2(p.x * cos(rot1) - p.y * sin(rot1), p.x * sin(rot1) + p.y * cos(rot1));
        vec2 p2 = vec2(p.x * cos(rot2) - p.y * sin(rot2), p.x * sin(rot2) + p.y * cos(rot2));

        float line = 0.0;
        float accent = 0.0;

        if (uStyle < 0.5) {
          // 0: Hexagonal accelerator / prism ring
          line = glowLine(abs(sdPolygon(p1, 0.72, 6.0)), 26.0) * 1.1 +
                 glowLine(abs(sdPolygon(p2, 0.48, 6.0)), 30.0) * 0.85 +
                 glowLine(r - 0.88, 28.0) * 0.7;
          accent = smoothstep(0.92, 0.99, cos(safeAtan(p1.y, p1.x) * 6.0)) *
                   smoothstep(0.46, 0.52, r) * (1.0 - smoothstep(0.84, 0.92, r)) * 1.2;
        } else if (uStyle < 1.5) {
          // 1: Clockwork / astrolabe dial
          float teeth = smoothstep(0.45, 0.75, cos(safeAtan(p1.y, p1.x) * 12.0)) *
                        smoothstep(0.78, 0.82, r) * (1.0 - smoothstep(0.90, 0.94, r));
          line = glowLine(r - 0.82, 32.0) + glowLine(r - 0.60, 34.0) * 0.85 + teeth * 0.95;
          accent = (exp(-abs(p2.x) * 38.0) + exp(-abs(p2.y) * 38.0)) * (1.0 - smoothstep(0.42, 0.58, r));
        } else if (uStyle < 2.5) {
          // 2: Interlocking prism star / syntax seal
          line = (glowLine(abs(sdPolygon(p1, 0.64, 3.0)), 28.0) +
                  glowLine(abs(sdPolygon(-p1, 0.64, 3.0)), 28.0)) * 0.95 +
                 glowLine(r - 0.86, 30.0) * 0.9;
          float a2 = safeAtan(p2.y, p2.x);
          accent = smoothstep(0.70, 0.95, sin(a2 * 16.0) * cos(a2 * 5.0)) *
                   smoothstep(0.68, 0.74, r) * (1.0 - smoothstep(0.80, 0.85, r)) * 1.15;
        } else if (uStyle < 3.5) {
          // 3: High-voltage oscilloscope waveform ring
          float waveR = 0.68 + 0.10 * sin(a0 * 8.0 + uTime * 8.0 * uSpinDir);
          line = glowLine(r - waveR, 28.0) * 1.2 + glowLine(r - 0.88, 30.0) * 0.65;
          accent = glowLine(r - 0.36, 26.0) * (0.5 + 0.5 * cos(a0 * 12.0 - uTime * 10.0));
        } else if (uStyle < 4.5) {
          // 4: Void eclipse corona ring
          float corona = glowLine(r - 0.64, 18.0) * (0.75 + 0.35 * sin(a0 * 5.0 + uTime * 5.0));
          line = corona * 1.25 + glowLine(r - 0.88, 24.0) * 0.6;
          accent = glowLine(r - 0.52, 26.0) * 1.1;
        } else {
          // 5: 90-degree orthogonal cyber reticle
          vec2 ap = abs(p);
          float boxOuter = max(ap.x, ap.y);
          float cornerMask = step(0.45, min(ap.x, ap.y));
          line = glowLine(boxOuter - 0.78, 30.0) * (0.35 + 0.85 * cornerMask) +
                 glowLine(boxOuter - 0.44, 32.0) * 0.7;
          accent = (exp(-abs(p.x) * 42.0) + exp(-abs(p.y) * 42.0)) *
                   smoothstep(0.24, 0.30, r) * (1.0 - smoothstep(0.82, 0.88, r));
        }

        float edgeFade = 1.0 - smoothstep(0.92, 1.0, r);
        vec3 col = uPrimaryColor * line * 1.2 + uSecondaryColor * accent * 1.3 +
                   uCoreColor * max(line, accent) * 0.45;
        float teamScale = 1.0;
        float bezel = 0.0;
        if (uTeamRelation >= -0.5) {
          float isAlly = step(uTeamRelation, 0.5);
          float isEnemy = step(0.5, uTeamRelation) * step(uTeamRelation, 1.5);
          vec3 bezelCol = getTeamBezelColor(uTeamRelation, uColorblind);
          bezel = glowLine(r - 0.92, 26.0);
          col = mix(col * mix(1.0, 0.62, isAlly), bezelCol * (isEnemy > 0.5 ? 1.35 : 1.0), clamp(bezel * 0.92, 0.0, 1.0));
          teamScale = mix(1.0, 0.65, isAlly * (1.0 - bezel));
        }
        col = softClampHdr(col * uIntensity, 2.15);
        float alpha = clamp((line + accent + bezel * 0.9) * edgeFade * uIntensity * teamScale, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Three.js r160-safe volumetric Fresnel-core beam cylinder shader for linear rails,
 * lasers, lances, and packet streams. Accepts either `(opts)` or `(noiseTex, opts)`.
 */
export function createVolumetricBeamMaterial(arg0, arg1) {
  let noiseTex = null;
  let opts = {};
  if (arg0 && arg0.isTexture) {
    noiseTex = arg0;
    opts = arg1 || {};
  } else {
    opts = arg0 || {};
    noiseTex = opts.noiseTex || null;
  }

  const {
    depthShared = null,
    colorDark = '#062c44',
    colorMid = '#1cd8ff',
    colorCore = '#f4ffff',
    scrollSpeed = 3.8,
    hdrBoost = 1.85,
    contactWidth = 0.55,
    additive = true,
    teamRelation = undefined,
    relation = undefined,
  } = opts;

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      ...makeDepthUniforms(depthShared),
      ...makeTeamUniforms({ teamRelation, relation }),
      uNoise: { value: noiseTex },
      uHasNoise: { value: noiseTex ? 1.0 : 0.0 },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uProgress: { value: 1 },
      uErode: { value: 0 },
      uScrollSpeed: { value: scrollSpeed },
      uHdrBoost: { value: hdrBoost },
      uContactWidth: { value: contactWidth },
      uColorDark: { value: new THREE.Color(colorDark) },
      uColorMid: { value: new THREE.Color(colorMid) },
      uColorCore: { value: new THREE.Color(colorCore) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-5));
        vViewDir = normalize(cameraPosition - wp.xyz + vec3(1e-5));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${DEPTH_FADE_GLSL}
      ${TEAM_RELATION_GLSL}
      ${SOFT_CLAMP_HDR_GLSL}
      uniform sampler2D uNoise;
      uniform float uHasNoise;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uProgress;
      uniform float uErode;
      uniform float uScrollSpeed;
      uniform float uHdrBoost;
      uniform float uContactWidth;
      uniform vec3 uColorDark;
      uniform vec3 uColorMid;
      uniform vec3 uColorCore;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        if (uOpacity <= 0.001) discard;
        // CylinderGeometry UV.y runs 0 -> 1 along length; flip to match z=0 -> z=+len
        float along = 1.0 - clamp(vUv.y, 0.0, 1.0);
        float tipMask = 1.0 - smoothstep(max(0.001, uProgress - 0.08), max(0.01, uProgress), along);
        float baseFade = smoothstep(0.0, 0.05, along) * (1.0 - smoothstep(0.93, 1.0, along));

        vec3 nW = normalize(vNormalW + vec3(1e-5));
        vec3 vD = normalize(vViewDir + vec3(1e-5));
        float ndotv = clamp(abs(dot(nW, vD)), 0.0, 1.0);

        // Hot central spine + crisp outer sheath
        float coreSpine = pow(max(0.0001, ndotv), 1.65);
        float rimSheath = pow(max(0.0001, 1.0 - ndotv), 2.1);

        float streak = 0.55 + 0.45 * sin(along * 26.0 - uTime * uScrollSpeed * 4.0 + vUv.x * 6.2831853);
        float nVal = streak;
        if (uHasNoise > 0.5) {
          vec4 ns = texture2D(uNoise, vec2(vUv.x * 2.0, along * 2.8 - uTime * uScrollSpeed));
          nVal = ns.g * 0.55 + ns.b * 0.45;
        }

        float energy = clamp((coreSpine * 0.82 + nVal * 0.36 + rimSheath * 0.25) * tipMask * baseFade, 0.0, 1.0);
        float erodeMask = smoothstep(uErode, uErode + 0.16, energy);
        float erodeEdge = smoothstep(uErode, uErode + 0.04, energy) *
                          (1.0 - smoothstep(uErode + 0.04, uErode + 0.16, energy)) *
                          step(0.01, uErode);

        float depthDiff = getSceneDepthDiff();
        float contactFlare = (1.0 - smoothstep(0.0, max(0.01, uContactWidth), depthDiff)) * step(0.5, uHasDepth);

        vec3 col = mix(uColorDark, uColorMid, smoothstep(0.12, 0.52, energy));
        col = mix(col, uColorCore * uHdrBoost, smoothstep(0.54, 0.88, coreSpine * tipMask + nVal * 0.22));
        col += uColorCore * (contactFlare * 0.85 + erodeEdge * 0.95) * uHdrBoost;

        float teamAlphaMul = 1.0;
        if (uTeamRelation >= -0.5) {
          float isAlly = step(uTeamRelation, 0.5);
          float isEnemy = step(0.5, uTeamRelation) * step(uTeamRelation, 1.5);
          vec3 bezelCol = getTeamBezelColor(uTeamRelation, uColorblind);
          col = mix(col, bezelCol * (isEnemy > 0.5 ? 1.35 : 1.02), rimSheath * (isEnemy > 0.5 ? 0.65 : 0.45));
          teamAlphaMul = mix(1.0, 0.78, isAlly);
        }

        col = softClampHdr(col, 2.15);
        float alpha = clamp(erodeMask * uOpacity * teamAlphaMul, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Stylized 3-value solid VFX shader for sculpted architectural drops, orthogonal cages,
 * erupted fault slabs, and fluid wave crests. Combines dark-to-HDR Fresnel rim,
 * thresholded alpha erosion dissolve, and WebGL2 depth-softened contact seams.
 * Accepts either `(opts)` or `(noiseTex, opts)`.
 */
export function createStylizedSolidMaterial(arg0, arg1) {
  let noiseTex = null;
  let opts = {};
  if (arg0 && arg0.isTexture) {
    noiseTex = arg0;
    opts = arg1 || {};
  } else {
    opts = arg0 || {};
    noiseTex = opts.noiseTex || null;
  }

  const {
    depthShared = null,
    colorDark = '#101828',
    colorMid = '#22a6e8',
    colorCore = '#e8ffff',
    fresnelPower = 2.2,
    contactWidth = 0.55,
    hdrBoost = 1.6,
    additive = false,
    teamRelation = undefined,
    relation = undefined,
  } = opts;

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: !additive,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      ...makeDepthUniforms(depthShared),
      ...makeTeamUniforms({ teamRelation, relation }),
      uNoise: { value: noiseTex },
      uHasNoise: { value: noiseTex ? 1.0 : 0.0 },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uDissolve: { value: 0 },
      uFresnelPower: { value: fresnelPower },
      uContactWidth: { value: contactWidth },
      uHdrBoost: { value: hdrBoost },
      uColorDark: { value: new THREE.Color(colorDark) },
      uColorMid: { value: new THREE.Color(colorMid) },
      uColorCore: { value: new THREE.Color(colorCore) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-5));
        vViewDir = normalize(cameraPosition - wp.xyz + vec3(1e-5));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${DEPTH_FADE_GLSL}
      ${TEAM_RELATION_GLSL}
      ${SOFT_CLAMP_HDR_GLSL}
      uniform sampler2D uNoise;
      uniform float uHasNoise;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uDissolve;
      uniform float uFresnelPower;
      uniform float uContactWidth;
      uniform float uHdrBoost;
      uniform vec3 uColorDark;
      uniform vec3 uColorMid;
      uniform vec3 uColorCore;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        if (uOpacity <= 0.001) discard;
        vec3 nW = normalize(vNormalW + vec3(1e-5));
        vec3 vD = normalize(vViewDir + vec3(1e-5));
        float ndotv = clamp(abs(dot(nW, vD)), 0.0, 1.0);
        float fresnel = pow(max(0.0001, 1.0 - ndotv), max(0.1, uFresnelPower));

        // Stylized top-key directional light
        vec3 keyDir = normalize(vec3(0.35, 0.85, 0.40));
        float keyShade = clamp(dot(nW, keyDir) * 0.5 + 0.5, 0.0, 1.0);

        float nVal = 0.55 + 0.45 * sin(vUv.x * 14.0 + vUv.y * 12.0 - uTime * 2.2);
        float caustic = 0.0;
        if (uHasNoise > 0.5) {
          vec4 ns = texture2D(uNoise, vec2(vUv.x * 2.0 + uTime * 0.18, vUv.y * 2.0 - uTime * 0.24));
          nVal = ns.r * 0.7 + ns.g * 0.3;
          caustic = smoothstep(0.55, 0.92, ns.a);
        }

        float dissolveMask = 1.0;
        float erodeEdge = 0.0;
        if (uDissolve > 0.001) {
          float field = clamp(nVal * 0.82 + (1.0 - vUv.y) * 0.18, 0.0, 1.0);
          dissolveMask = smoothstep(uDissolve, uDissolve + 0.14, field);
          erodeEdge = smoothstep(uDissolve, uDissolve + 0.035, field) *
                      (1.0 - smoothstep(uDissolve + 0.035, uDissolve + 0.14, field));
        }

        float depthDiff = getSceneDepthDiff();
        float contactRim = (1.0 - smoothstep(0.0, max(0.01, uContactWidth), depthDiff)) * step(0.5, uHasDepth);

        vec3 col = mix(uColorDark, uColorMid, smoothstep(0.18, 0.82, keyShade));
        col = mix(col, uColorMid * 1.25, caustic * 0.35);
        col += uColorCore * (fresnel * 0.95 + contactRim * 1.15 + erodeEdge * 1.45) * uHdrBoost;

        float teamAlphaMul = 1.0;
        if (uTeamRelation >= -0.5) {
          float isAlly = step(uTeamRelation, 0.5);
          float isEnemy = step(0.5, uTeamRelation) * step(uTeamRelation, 1.5);
          vec3 bezelCol = getTeamBezelColor(uTeamRelation, uColorblind);
          float edgeMask = clamp(max(fresnel, contactRim), 0.0, 1.0);
          col = mix(col, bezelCol * (isEnemy > 0.5 ? 1.32 : 1.0), edgeMask * 0.55);
          teamAlphaMul = mix(1.0, 0.82, isAlly);
        }

        col = softClampHdr(col, 2.15);
        float alpha = clamp(dissolveMask * uOpacity * teamAlphaMul, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Single-draw-call instanced ground scorch / cracked-circuit impact decal shader.
 * Pair with an InstancedBufferGeometry carrying per-instance attributes:
 *   - iTransform: vec4(wx, wy, wz, radius)
 *   - iState:     vec4(age01, rotRad, styleId, seed)
 *   - iGlow:      vec4(glowR, glowG, glowB, opacity)
 */
export function createScorchDecalMaterial(
  noiseTex = null,
  {
    lowQuality = false,
    reducedMotion = false,
  } = {},
) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uNoise: { value: noiseTex },
      uHasNoise: { value: noiseTex ? 1.0 : 0.0 },
      uTime: { value: 0.0 },
      uLow: { value: lowQuality ? 1.0 : 0.0 },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 iTransform;
      attribute vec4 iState;
      attribute vec4 iGlow;

      varying vec2 vLocal;
      varying vec4 vState;
      varying vec4 vGlow;

      void main() {
        vLocal = position.xz;
        vState = iState;
        vGlow = iGlow;
        float rad = max(0.0, iTransform.w);
        vec3 wp = vec3(
          iTransform.x + position.x * rad,
          iTransform.y,
          iTransform.z + position.z * rad
        );
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${SOFT_CLAMP_HDR_GLSL}
      uniform sampler2D uNoise;
      uniform float uHasNoise;
      uniform float uTime;
      uniform float uLow;
      uniform float uReducedMotion;

      varying vec2 vLocal;
      varying vec4 vState;
      varying vec4 vGlow;

      void main() {
        float age = clamp(vState.x, 0.0, 1.0);
        float baseOp = vGlow.a;
        if (baseOp <= 0.002 || age >= 1.0) discard;

        float r = length(vLocal);
        if (r > 1.0) discard;

        float c = cos(vState.y);
        float s = sin(vState.y);
        vec2 p = vec2(vLocal.x * c - vLocal.y * s, vLocal.x * s + vLocal.y * c);
        float seed = vState.w;
        float styleId = vState.z;

        // Primary soot & fracture noise tap
        vec2 uv0 = p * 0.5 + 0.5;
        vec2 nUv = uv0 * 1.45 + vec2(seed * 0.37, seed * 0.71);
        float sootN = 0.55;
        float crackN = 0.0;
        if (uHasNoise > 0.5) {
          vec4 ns = texture2D(uNoise, nUv);
          sootN = ns.r;
          crackN = ns.a;
        } else {
          sootN = 0.5 + 0.35 * sin(p.x * 6.0 + seed) * cos(p.y * 6.0 - seed);
          crackN = abs(sin(p.x * 9.0 + p.y * 7.0 + seed));
        }

        // Manhattan PCB circuit trace grid clipped inside the fracture radius
        vec2 grid = abs(fract(p * (styleId > 1.5 ? 6.0 : 5.0) + vec2(seed * 0.25)) - 0.5);
        float traceLine = 1.0 - smoothstep(0.03, 0.085, min(grid.x, grid.y));
        float padNode = 1.0 - smoothstep(0.07, 0.13, length(grid - vec2(0.5)));

        // Radial fracture seams radiating from epicenter (stronger on siege ram / tower collapse)
        float ang = (r > 0.0001) ? atan(p.y, p.x) : 0.0;
        float spokeFreq = styleId > 0.5 ? 7.0 : 5.0;
        float radialCrack = pow(max(0.0001, abs(sin(ang * spokeFreq + sootN * 2.4 + seed * 3.1))), 14.0);
        float crackMask = clamp(smoothstep(0.56, 0.86, crackN) * 0.85 + radialCrack * 0.65, 0.0, 1.0);
        crackMask *= smoothstep(0.05, 0.22, r) * (1.0 - smoothstep(0.62, 0.94, r));

        float circuitMask = (traceLine * 0.82 + padNode * 0.55) * (1.0 - smoothstep(0.42, 0.84, r));
        float seamMask = clamp(max(crackMask, circuitMask * (0.45 + 0.55 * sootN)), 0.0, 1.0);

        // Organic charred server-floor silhouette
        float edgeR = 0.72 + sootN * 0.24 + (styleId > 1.5 ? 0.04 : 0.0);
        float scorchCore = 1.0 - smoothstep(edgeR * 0.28, edgeR, r);
        float outerRim = smoothstep(edgeR * 0.42, edgeR * 0.72, r) * (1.0 - smoothstep(edgeR * 0.72, edgeR, r));

        // Thermal ember cooling curve: bright HDR flare early -> warm smolder -> clean erosion over final 28%
        float hotPhase = 1.0 - smoothstep(0.0, 0.18, age);
        float coolPhase = 1.0 - smoothstep(0.18, 0.78, age);
        float flicker = (uLow > 0.5 || uReducedMotion > 0.5)
          ? 1.0
          : (0.86 + 0.14 * sin(uTime * 6.5 + seed * 9.0 + r * 5.0));
        float emberPower = (0.28 + 0.52 * coolPhase + 0.55 * hotPhase) * flicker;

        // Erosion dissolve over final 28% of lifetime (age 0.72 -> 1.0)
        float erodeProg = smoothstep(0.72, 1.0, age);
        float field = clamp(scorchCore * 0.78 + sootN * 0.34, 0.0, 1.0);
        float erodeMask = 1.0 - smoothstep(max(0.0, field - 0.14), field + 0.04, erodeProg * 1.06);

        vec3 charredCol = vec3(0.035, 0.045, 0.06);
        vec3 rimTint = mix(charredCol, vGlow.rgb * 0.22, outerRim * 0.5);
        vec3 emberCol = vGlow.rgb * seamMask * emberPower * (uLow > 0.5 ? 0.95 : 1.32);
        vec3 finalCol = softClampHdr(rimTint + emberCol, 2.15);

        float alpha = clamp((scorchCore * 0.84 + seamMask * 0.52 * (0.4 + 0.6 * coolPhase)) * erodeMask * baseOp, 0.0, 0.94);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
}
