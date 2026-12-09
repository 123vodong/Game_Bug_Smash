/**
 * Unified Optical VFX Post-Processing Pass (place AFTER OutputPass) and
 * zero-allocation ImpactPostController with multi-effect arbitration,
 * reducedMotion clamping, and quality-tier mode gating.
 *
 * Capabilities:
 *  - Expanding radial optical shockwave refraction + chromatic fringe
 *  - Localized thermal heat-haze shimmer
 *  - Spherical lens refraction (shields / stasis bubbles)
 *  - Einstein-ring gravitational lensing + event horizon
 *  - 5 bespoke 1-3 frame graphic impact modes (disabled under reducedMotion / lite):
 *      0 = Shattered Clockwork / Radial Dial
 *      1 = Diagonal Dimension-Cut Slash Inversion
 *      2 = Pitch-Black Solar Eclipse Corona
 *      3 = Shattered Voronoi Crystal Fracture
 *      4 = High-Voltage Inverted RGB Scan-Glitch
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const ImpactPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAspect: { value: 16 / 9 },
    uTargetUV: { value: new THREE.Vector2(0.5, 0.5) },
    uImpactFrame: { value: 0 },
    uImpactMode: { value: 0 },
    uImpactAngle: { value: -0.45 },
    uColorWash: { value: 0 },
    uWashColorA: { value: new THREE.Color('#20e0c0') },
    uWashColorB: { value: new THREE.Color('#f6f8b0') },
    uChroma: { value: 0 },
    uFlash: { value: 0 },
    uShockwaveProgress: { value: 0 },
    uShockwaveStrength: { value: 0 },
    uHeatHaze: { value: 0 },
    uBubbleDistort: { value: 0 },
    uBubbleRadius: { value: 0.28 },
    uBlackHoleMass: { value: 0 },
    uBlackHoleRadius: { value: 0.14 },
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
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uAspect;
    uniform vec2 uTargetUV;
    uniform float uImpactFrame;
    uniform float uImpactMode;
    uniform float uImpactAngle;
    uniform float uColorWash;
    uniform vec3 uWashColorA;
    uniform vec3 uWashColorB;
    uniform float uChroma;
    uniform float uFlash;
    uniform float uShockwaveProgress;
    uniform float uShockwaveStrength;
    uniform float uHeatHaze;
    uniform float uBubbleDistort;
    uniform float uBubbleRadius;
    uniform float uBlackHoleMass;
    uniform float uBlackHoleRadius;
    varying vec2 vUv;

    float sq(float x) {
      return x * x;
    }

    float hash11(float p) {
      p = fract(p * 0.1031);
      p *= p + 33.33;
      p *= p + p;
      return fract(p);
    }

    vec2 hash22(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return fract(sin(p) * 43758.5453);
    }

    float angularNoise(float ang, float freq, float seed) {
      float x = (ang / 6.2831853 + 0.5) * freq;
      float i = floor(x);
      float f = fract(x);
      float u = f * f * (3.0 - 2.0 * f);
      float a = hash11(mod(i, freq) + seed * 37.0);
      float b = hash11(mod(i + 1.0, freq) + seed * 37.0);
      return mix(a, b, u);
    }

    float voronoiCrack(vec2 x) {
      vec2 n = floor(x);
      vec2 f = fract(x);
      float md = 8.0;
      vec2 mr = vec2(0.0);
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 r = g + hash22(n + g) - f;
          float d = dot(r, r);
          if (d < md) {
            md = d;
            mr = r;
          }
        }
      }
      md = 8.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 r = g + hash22(n + g) - f;
          vec2 diff = r - mr;
          if (dot(diff, diff) > 0.0001) {
            md = min(md, dot(0.5 * (mr + r), normalize(diff + vec2(1e-5))));
          }
        }
      }
      return md;
    }

    float speedLines(float ang, float r, float seed) {
      float l1 = angularNoise(ang, 160.0, 2.0 + seed);
      float l2 = angularNoise(ang, 320.0, 8.0 + seed);
      float base = clamp(l1 * 0.5 + l2 * 0.65, 0.0, 1.0);
      return pow(max(0.0001, base), 3.0) * smoothstep(0.12, 0.36, r);
    }

    void main() {
      // Dormant fast-path: single texture fetch when no optical VFX are active
      float activeSum = uImpactFrame + uColorWash + uChroma + uFlash +
                        uShockwaveStrength + uHeatHaze + uBubbleDistort + uBlackHoleMass;
      if (activeSum <= 0.001) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }

      vec2 uv = vUv;
      vec2 toTarget = uv - uTargetUV;
      vec2 toAspect = vec2(toTarget.x * max(0.0001, uAspect), toTarget.y);
      float r = length(toAspect);
      float ang = (r > 1e-4) ? atan(toAspect.y, toAspect.x) : 0.0;
      vec2 radDir = (r > 1e-4) ? (toTarget / max(length(toTarget), 0.0001)) : vec2(0.0);

      // 1. Expanding radial optical shockwave refraction
      float shockCa = 0.0;
      if (uShockwaveStrength > 0.001 && uShockwaveProgress > 0.001 && uShockwaveProgress < 0.999) {
        float waveR = uShockwaveProgress * 1.15;
        float distWave = r - waveR;
        float bandArg = distWave / 0.065;
        float waveBand = exp(-(bandArg * bandArg));
        float fadeWave = (1.0 - uShockwaveProgress) * uShockwaveStrength;
        uv += radDir * sin(distWave * 42.0) * waveBand * 0.024 * fadeWave;
        shockCa = waveBand * fadeWave * 0.014;
      }

      // 2. Localized thermal heat-haze shimmer
      if (uHeatHaze > 0.001) {
        float heatMask = exp(-r * r * 5.2) * uHeatHaze;
        float hX = sin(uv.y * 58.0 - uTime * 14.0 + uv.x * 16.0);
        float hY = cos(uv.x * 46.0 - uTime * 11.5);
        uv += vec2(hX, hY) * 0.0038 * heatMask;
      }

      // 3. Spherical lens refraction (shields / stasis bubbles)
      if (uBubbleDistort > 0.001 && r < uBubbleRadius * 1.08) {
        float normR = clamp(r / max(uBubbleRadius, 0.001), 0.0, 1.0);
        float lens = sin(normR * 3.14159265);
        uv -= toTarget * (lens * lens * 0.048 * uBubbleDistort * (1.0 + 0.45 * normR));
      }

      // 4. Einstein-ring gravitational lensing
      float bhPhoton = 0.0;
      float bhCoreMask = 0.0;
      if (uBlackHoleMass > 0.001) {
        float rs = max(uBlackHoleRadius, 0.02);
        float outside = smoothstep(rs * 0.72, rs * 1.08, r);
        float bend = (rs * rs * 1.65 * uBlackHoleMass) / max(r * r + rs * 0.25, 0.004);
        uv -= radDir * min(bend, 0.22) * outside;
        float ringArg = (r - rs * 1.06) / max(rs * 0.16, 0.005);
        bhPhoton = exp(-(ringArg * ringArg)) * uBlackHoleMass;
        bhCoreMask = (1.0 - smoothstep(rs * 0.68, rs * 0.96, r)) * uBlackHoleMass;
      }

      // Sample scene with optional radial chromatic aberration
      float totalCa = uChroma + shockCa;
      vec3 col;
      if (totalCa > 0.0005) {
        vec2 caOff = radDir * totalCa;
        col.r = texture2D(tDiffuse, clamp(uv + caOff, 0.001, 0.999)).r;
        col.g = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).g;
        col.b = texture2D(tDiffuse, clamp(uv - caOff, 0.001, 0.999)).b;
      } else {
        col = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
      }

      if (bhCoreMask > 0.001) col *= (1.0 - clamp(bhCoreMask, 0.0, 1.0));
      if (bhPhoton > 0.001) col += mix(uWashColorA, uWashColorB, 0.5) * bhPhoton * 1.65;

      // 5. Color wash & brief radial flash
      if (uColorWash > 0.001) {
        vec3 wash = mix(uWashColorA, uWashColorB, smoothstep(0.1, 0.9, vUv.x + vUv.y * 0.35));
        col = mix(col, col * wash * 1.35 + wash * 0.14, clamp(uColorWash, 0.0, 0.85));
      }
      if (uFlash > 0.001) {
        float radialFlash = exp(-r * r * 2.2) * uFlash;
        col += mix(uWashColorB, vec3(1.0), 0.6) * radialFlash * 0.85;
      }

      // 6. Bespoke 1-3 frame graphic impact frames
      if (uImpactFrame > 0.001) {
        float safeMode = clamp(uImpactMode, 0.0, 4.0);
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        float lines = speedLines(ang, r, floor(safeMode + 0.5));
        vec3 impactCol = col;

        if (safeMode < 0.5) {
          // Mode 0: Shattered clockwork dial inversion
          float dial = exp(-sq((r - 0.34) * 42.0)) + exp(-sq((r - 0.44) * 34.0));
          float ticks = smoothstep(0.94, 0.99, cos(ang * 12.0)) * smoothstep(0.32, 0.36, r) * (1.0 - smoothstep(0.42, 0.46, r));
          float ink = step(0.38, 1.0 - lum);
          impactCol = mix(vec3(0.03, 0.04, 0.06), uWashColorB, ink) + uWashColorA * (dial + ticks + lines * 0.9);
        } else if (safeMode < 1.5) {
          // Mode 1: Diagonal dimension-cut slash inversion
          float ca = cos(uImpactAngle), sa = sin(uImpactAngle);
          vec2 rot = vec2(toAspect.x * ca - toAspect.y * sa, toAspect.x * sa + toAspect.y * ca);
          float cut = exp(-abs(rot.y) * 55.0);
          float sideInvert = step(0.0, rot.y);
          vec3 hi = mix(vec3(0.04, 0.01, 0.02), uWashColorA, step(0.32, lum));
          impactCol = mix(hi, 1.0 - hi, sideInvert * 0.78) + vec3(1.0) * cut * 1.8 + uWashColorB * lines * 0.8;
        } else if (safeMode < 2.5) {
          // Mode 2: Pitch-black solar eclipse corona
          float sun = 1.0 - smoothstep(0.18, 0.21, r);
          float corona = exp(-sq((r - 0.22) * 18.0)) * (1.2 + lines * 2.2);
          impactCol = mix(vec3(0.02, 0.015, 0.03), uWashColorA * 1.4, corona + lines * 0.7) * (1.0 - sun);
        } else if (safeMode < 3.5) {
          // Mode 3: Shattered Voronoi crystal fracture
          float crack = 1.0 - smoothstep(0.01, 0.06, voronoiCrack(toAspect * 6.5));
          impactCol = mix(vec3(0.03, 0.07, 0.14), uWashColorA, step(0.42, lum)) +
                      mix(uWashColorB, vec3(1.0), 0.7) * (crack * 1.5 + lines * 0.65);
        } else {
          // Mode 4: High-voltage RGB scan-glitch inversion
          float scan = step(0.5, fract(vUv.y * 90.0 + uTime * 20.0));
          vec3 inv = vec3(1.0) - col;
          impactCol = mix(inv * uWashColorA * 1.5, vec3(0.02, 0.03, 0.08), scan * 0.55) +
                      uWashColorB * lines * 1.15;
        }

        col = mix(col, impactCol, clamp(uImpactFrame, 0.0, 1.0));
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createImpactPostPass(aspect = 16 / 9) {
  const pass = new ShaderPass(ImpactPostShader);
  pass.uniforms.uAspect.value = aspect;
  pass.enabled = false;
  return pass;
}

export function resetImpactPostUniforms(pass) {
  if (!pass || !pass.uniforms) return;
  const u = pass.uniforms;
  u.uImpactFrame.value = 0;
  u.uColorWash.value = 0;
  u.uChroma.value = 0;
  u.uFlash.value = 0;
  u.uShockwaveProgress.value = 0;
  u.uShockwaveStrength.value = 0;
  u.uHeatHaze.value = 0;
  u.uBubbleDistort.value = 0;
  u.uBlackHoleMass.value = 0;
}

const _projTmp = new THREE.Vector3();

/**
 * Projects a world-space VFX anchor into screen UV space for optical shockwaves/lensing.
 * Accepts either a THREE.Vector3 or plain { x, y, z } object.
 * Returns false if the anchor is behind the camera so callers can suppress offscreen warps.
 */
export function setImpactTargetWorldPos(pass, worldPos, camera) {
  if (!pass || !pass.uniforms || !worldPos || !camera) return false;
  _projTmp.set(worldPos.x || 0, worldPos.y || 0, worldPos.z || 0).project(camera);
  if (_projTmp.z > 1.0) return false;
  pass.uniforms.uTargetUV.value.set(
    _projTmp.x * 0.5 + 0.5,
    _projTmp.y * 0.5 + 0.5,
  );
  return true;
}

/**
 * Zero-allocation arbitration controller for ImpactPostPass.
 * Merges concurrent optical impulses without clobbering stronger active effects,
 * enforces reducedMotion and quality-tier ('full' | 'lite' | 'off') caps, and
 * monotonically decays every uniform cleanly to 0.0 (restoring the dormant fast-path).
 */
export function createImpactController(pass) {
  let mode = 'full';
  let reducedMotion = false;

  // Channel state (flat numbers, zero per-frame allocations)
  let shockStrength = 0;
  let shockProgress = 0;
  let shockDur = 0.38;

  let flashVal = 0;
  let flashRate = 6.0;

  let washVal = 0;
  let washRate = 2.5;

  let chromaVal = 0;
  let chromaRate = 5.5;

  let impactVal = 0;
  let impactRate = 16.0;

  let heatVal = 0;
  let heatRate = 2.0;

  let bubbleVal = 0;
  let bubbleRate = 2.2;

  let bhVal = 0;
  let bhRate = 1.8;

  function syncUniforms() {
    if (!pass || !pass.uniforms) return;
    const u = pass.uniforms;
    u.uShockwaveStrength.value = shockStrength;
    u.uShockwaveProgress.value = shockProgress;
    u.uFlash.value = flashVal;
    u.uColorWash.value = washVal;
    u.uChroma.value = chromaVal;
    u.uImpactFrame.value = impactVal;
    u.uHeatHaze.value = heatVal;
    u.uBubbleDistort.value = bubbleVal;
    u.uBlackHoleMass.value = bhVal;
    const activeSum = shockStrength + flashVal + washVal + chromaVal
      + impactVal + heatVal + bubbleVal + bhVal;
    pass.enabled = mode !== 'off' && activeSum > 0.0005;
  }

  function reset() {
    shockStrength = 0;
    shockProgress = 0;
    flashVal = 0;
    washVal = 0;
    chromaVal = 0;
    impactVal = 0;
    heatVal = 0;
    bubbleVal = 0;
    bhVal = 0;
    resetImpactPostUniforms(pass);
    if (pass) pass.enabled = false;
  }

  function setReducedMotion(flag) {
    reducedMotion = !!flag;
    if (reducedMotion) {
      impactVal = 0;
      chromaVal = 0;
      if (flashVal > 0.3) flashVal = 0.3;
      syncUniforms();
    }
  }

  function setMode(nextMode) {
    if (nextMode !== 'full' && nextMode !== 'lite' && nextMode !== 'off') return;
    mode = nextMode;
    if (mode === 'off') {
      reset();
      return;
    }
    if (mode === 'lite') {
      impactVal = 0;
      chromaVal = 0;
      heatVal = 0;
      bubbleVal = 0;
      bhVal = 0;
    }
    syncUniforms();
  }

  function trigger(opts = {}) {
    if (!pass || !pass.uniforms || mode === 'off') return;
    const u = pass.uniforms;

    let onScreen = true;
    if (opts.worldPos && opts.camera) {
      onScreen = setImpactTargetWorldPos(pass, opts.worldPos, opts.camera);
    }

    const baseDur = opts.dur > 0.04 ? opts.dur : 0.42;

    if (opts.washA !== undefined && opts.washA !== null) {
      u.uWashColorA.value.set(opts.washA);
    }
    if (opts.washB !== undefined && opts.washB !== null) {
      u.uWashColorB.value.set(opts.washB);
    }

    // Shockwave (allowed in both 'full' and 'lite' when anchor is on-screen)
    if (onScreen && opts.shockwave > 0) {
      const req = Math.min(1.5, opts.shockwave);
      const remaining = shockStrength * (1.0 - shockProgress);
      if (req >= remaining) {
        shockStrength = req;
        shockProgress = 0.002;
        shockDur = opts.shockDur > 0.06 ? opts.shockDur : 0.36;
      }
    }

    // Radial flash
    if (opts.flash > 0) {
      let reqFlash = Math.min(1.2, opts.flash);
      if (reducedMotion) reqFlash = Math.min(0.3, reqFlash * 0.35);
      if (reqFlash > flashVal) {
        flashVal = reqFlash;
        flashRate = 1.0 / Math.max(0.08, Math.min(0.35, baseDur * 0.45));
      }
    }

    // Color wash
    if (opts.colorWash > 0) {
      const reqWash = Math.min(0.85, opts.colorWash);
      if (reqWash > washVal) {
        washVal = reqWash;
        washRate = 1.0 / Math.max(0.12, baseDur);
      }
    }

    // Full-mode-only channels (disabled in 'lite' mode)
    if (mode === 'full') {
      if (!reducedMotion && opts.chroma > 0) {
        const reqChroma = Math.min(0.035, opts.chroma);
        if (reqChroma > chromaVal) {
          chromaVal = reqChroma;
          chromaRate = 1.0 / Math.max(0.08, Math.min(0.32, baseDur * 0.5));
        }
      }

      if (!reducedMotion && opts.impactFrame > 0) {
        const reqImp = Math.min(1.0, opts.impactFrame);
        if (reqImp >= impactVal) {
          impactVal = reqImp;
          impactRate = 1.0 / Math.max(0.045, Math.min(0.11, opts.impactDur || 0.075));
          if (Number.isFinite(opts.impactMode)) {
            u.uImpactMode.value = Math.max(0, Math.min(4, Math.round(opts.impactMode)));
          } else if (opts.impactMode !== undefined) {
            u.uImpactMode.value = 0;
          }
          if (Number.isFinite(opts.impactAngle)) {
            u.uImpactAngle.value = opts.impactAngle;
          }
        }
      }

      if (onScreen && opts.heatHaze > 0) {
        const reqHeat = Math.min(1.2, opts.heatHaze);
        if (reqHeat > heatVal) {
          heatVal = reqHeat;
          heatRate = 1.0 / Math.max(0.15, baseDur);
        }
      }

      if (onScreen && opts.bubbleDistort > 0) {
        const reqBubble = Math.min(1.2, opts.bubbleDistort);
        if (reqBubble > bubbleVal) {
          bubbleVal = reqBubble;
          bubbleRate = 1.0 / Math.max(0.15, baseDur);
          if (Number.isFinite(opts.bubbleRadius) && opts.bubbleRadius > 0) u.uBubbleRadius.value = opts.bubbleRadius;
        }
      }

      if (onScreen && opts.blackHoleMass > 0) {
        const reqBh = Math.min(1.2, opts.blackHoleMass);
        if (reqBh > bhVal) {
          bhVal = reqBh;
          bhRate = 1.0 / Math.max(0.18, baseDur);
          if (Number.isFinite(opts.blackHoleRadius) && opts.blackHoleRadius > 0) u.uBlackHoleRadius.value = opts.blackHoleRadius;
        }
      }
    }

    syncUniforms();
  }

  function update(dt, elapsed) {
    if (!pass || !pass.uniforms) return;
    pass.uniforms.uTime.value = elapsed || 0;
    if (mode === 'off') {
      if (pass.enabled) pass.enabled = false;
      return;
    }
    const prevSum = shockStrength + flashVal + washVal + chromaVal
      + impactVal + heatVal + bubbleVal + bhVal;
    if (prevSum <= 0.0005) {
      if (pass.enabled) pass.enabled = false;
      return;
    }
    const step = dt > 0 ? Math.min(dt, 0.1) : 0;
    if (step <= 0) {
      syncUniforms();
      return;
    }

    if (shockStrength > 0) {
      shockProgress += step / Math.max(0.06, shockDur);
      if (shockProgress >= 1.0) {
        shockProgress = 0;
        shockStrength = 0;
      }
    }

    if (flashVal > 0) {
      flashVal -= flashVal * flashRate * step + 0.08 * step;
      if (flashVal <= 0.001) flashVal = 0;
    }

    if (washVal > 0) {
      washVal -= washVal * washRate * step + 0.04 * step;
      if (washVal <= 0.001) washVal = 0;
    }

    if (chromaVal > 0) {
      chromaVal -= chromaVal * chromaRate * step + 0.004 * step;
      if (chromaVal <= 0.0004) chromaVal = 0;
    }

    if (impactVal > 0) {
      impactVal -= impactRate * step;
      if (impactVal <= 0.001) impactVal = 0;
    }

    if (heatVal > 0) {
      heatVal -= heatVal * heatRate * step + 0.05 * step;
      if (heatVal <= 0.001) heatVal = 0;
    }

    if (bubbleVal > 0) {
      bubbleVal -= bubbleVal * bubbleRate * step + 0.05 * step;
      if (bubbleVal <= 0.001) bubbleVal = 0;
    }

    if (bhVal > 0) {
      bhVal -= bhVal * bhRate * step + 0.04 * step;
      if (bhVal <= 0.001) bhVal = 0;
    }

    syncUniforms();
  }

  // Start disabled until an active optical VFX impulse fires
  syncUniforms();

  return {
    pass,
    trigger,
    setReducedMotion,
    setMode,
    update,
    reset,
    getMode: () => mode,
    isReducedMotion: () => reducedMotion,
  };
}
