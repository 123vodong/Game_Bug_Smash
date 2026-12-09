// units/hpbars.js - segmented MOBA billboard HP bars, one instanced draw call.
// Supports 100 HP minor ticks, 500/1000 HP major ticks, outer tower Firewall Plating
// gold segments (aMeta.w < -0.5 sentinel), translucent shield overlay, and damage-trail lag bar.
// Backward-compatible 7-arg add() signature.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
import * as THREE from 'three';

export class HpBars {
  constructor(scene, max = 400) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.aHp = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.aHp.setUsage(THREE.DynamicDrawUsage);
    // aMeta: x = shieldFrac (0..1), y = lagFrac (0..1), z = minorSegs, w = majorSegs (negative = turret plates)
    this.aMeta = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.aMeta.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aHp', this.aHp);
    geo.setAttribute('aMeta', this.aMeta);

    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      vertexShader: `
        attribute float aHp;
        attribute vec4 aMeta;
        varying float vHp;
        varying vec4 vMeta;
        varying vec2 vUv;
        varying vec3 vCol;
        void main(){
          vHp = aHp;
          vMeta = aMeta;
          vUv = uv;
          vCol = instanceColor;
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 c = instanceMatrix[3].xyz;
          vec2 sc = vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
          vec3 p = c + right * position.x * sc.x + up * position.y * sc.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying float vHp;
        varying vec4 vMeta;
        varying vec2 vUv;
        varying vec3 vCol;
        void main(){
          float bx = 0.018;
          float by = 0.13;
          bool hasPlates = vMeta.w < -0.5;
          bool outerBorder = (vUv.x < bx || vUv.x > 1.0 - bx || vUv.y < by || vUv.y > 1.0 - by);
          vec3 outCol;
          float outA = 0.96;
          if (outerBorder) {
            if (hasPlates) {
              outCol = (vUv.y > 1.0 - by * 0.65)
                ? vec3(0.98, 0.80, 0.28)
                : vec3(0.36, 0.27, 0.08);
              outA = 0.98;
            } else {
              // Metallic obsidian outer border with top antique-gold hairline
              outCol = (vUv.y > 1.0 - by * 0.55) ? vec3(0.45, 0.37, 0.20) : vec3(0.02, 0.035, 0.055);
            }
          } else {
            float ix = clamp((vUv.x - bx) / (1.0 - 2.0 * bx), 0.0, 1.0);
            float iy = clamp((vUv.y - by) / (1.0 - 2.0 * by), 0.0, 1.0);
            float sh = vMeta.x;
            float lag = max(vHp, vMeta.y);
            float minorN = vMeta.z;
            float majorN = vMeta.w;

            // Deep obsidian well background
            vec3 col = vec3(0.04, 0.065, 0.095);

            // Damage-trail amber/white lag segment
            if (ix <= lag && ix > vHp) {
              col = mix(vec3(0.95, 0.68, 0.28), vec3(1.0, 0.96, 0.85), iy);
            }

            // Primary HP gradient fill
            if (ix <= vHp) {
              float gloss = mix(0.76, 1.22, smoothstep(0.0, 1.0, iy));
              col = clamp(vCol * gloss, 0.0, 1.0);
            }

            // Translucent white/cyan overshield overlay (right-anchored if hp + sh > 1)
            if (sh > 0.001) {
              float shStart = (vHp + sh <= 1.0) ? vHp : max(0.0, 1.0 - sh);
              float shEnd = (vHp + sh <= 1.0) ? (vHp + sh) : 1.0;
              if (ix >= shStart && ix <= shEnd) {
                vec3 shCol = mix(vec3(0.62, 0.88, 0.98), vec3(0.96, 0.99, 1.0), iy);
                float a = (ix <= vHp) ? 0.68 : 0.92;
                col = mix(col, shCol, a);
              }
            }

            // Outer tower Firewall Plating (vMeta.w < -0.5 encodes -plateCount, e.g. -5.0)
            if (hasPlates) {
              float plates = -majorN;
              float cell = ix * plates;
              float distP = min(fract(cell), 1.0 - fract(cell));
              bool isDivider = ix > 0.025 && ix < 0.975 && distP < 0.044;
              bool isGoldBand = iy > 0.72;
              bool isGoldTrim = iy > 0.64 && iy <= 0.72;
              vec3 goldBright = vec3(0.98, 0.82, 0.30);
              vec3 goldWarm = vec3(0.88, 0.65, 0.16);
              if (isDivider) {
                col = (ix <= vHp && iy > 0.72) ? vec3(0.30, 0.20, 0.04) : vec3(0.06, 0.045, 0.02);
              } else if (ix <= vHp) {
                if (isGoldBand) col = mix(col, goldBright, 0.80);
                else if (isGoldTrim) col = mix(col, goldWarm, 0.48);
              } else if (isGoldBand) {
                col = mix(col, vec3(0.24, 0.18, 0.06), 0.38);
              }
            } else {
              // Minor 100-HP segment ticks (top 65% of bar height for clean MOBA read)
              if (minorN >= 2.0 && ix > 0.01 && ix < 0.99 && iy > 0.30) {
                float mf = fract(ix * minorN);
                float distM = min(mf, 1.0 - mf);
                if (distM < 0.032 * minorN * 0.22) {
                  col = mix(col, vec3(0.02, 0.03, 0.05), 0.78);
                }
              }

              // Major 500/1000-HP full-height bold ticks
              if (majorN >= 1.0 && ix > 0.01 && ix < 0.99) {
                float jf = fract(ix * majorN);
                float distJ = min(jf, 1.0 - jf);
                if (distJ < 0.022) {
                  col = vec3(0.01, 0.015, 0.025);
                }
              }
            }
            outCol = col;
          }

          gl_FragColor = vec4(outCol, outA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });

    this.inst = new THREE.InstancedMesh(geo, this.mat, max);
    this.inst.frustumCulled = false;
    this.inst.renderOrder = 50;
    this.inst.count = 0;
    this.inst.visible = false;
    this.inst.setColorAt(0, new THREE.Color());
    this.inst.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.inst);
    this.max = max;
    this.n = 0;
    this._m = new THREE.Matrix4();
    this._c = new THREE.Color();
  }

  begin() { this.n = 0; }

  /**
   * (x,y,z) scene units (bar centre), w/h size, frac 0..1, color hex.
   * Optional 8th parameter opts: { shield = 0, maxHp = 0, lag = 0, plates = 0 }.
   */
  add(x, y, z, w, h, frac, color, opts = null) {
    if (this.n >= this.max) return;
    const i = this.n++;
    const hpFrac = Math.max(0, Math.min(1, frac));
    this._m.makeScale(w, h, 1);
    this._m.setPosition(x, y, z);
    this.inst.setMatrixAt(i, this._m);
    this.inst.setColorAt(i, this._c.set(color));
    this.aHp.array[i] = hpFrac;

    let shFrac = 0;
    let lagFrac = hpFrac;
    let minorSegs = 0;
    let majorSegs = 0;
    if (opts) {
      const mhp = opts.maxHp > 0 ? opts.maxHp : 0;
      if (opts.shield > 0) shFrac = mhp > 0 ? Math.min(1, opts.shield / mhp) : Math.min(1, opts.shield);
      if (Number.isFinite(opts.lag)) lagFrac = Math.max(hpFrac, Math.min(1, opts.lag));
      if (opts.plates > 0) {
        minorSegs = 0;
        majorSegs = -Math.min(10, Math.round(opts.plates));
      } else if (mhp > 0) {
        const minorUnit = mhp > 3500 ? 500 : mhp > 1600 ? 250 : 100;
        const majorUnit = mhp > 3500 ? 1000 : 500;
        minorSegs = Math.min(18, mhp / minorUnit);
        majorSegs = mhp >= majorUnit * 1.5 ? Math.min(8, mhp / majorUnit) : 0;
      }
    } else if (w >= 1.5) {
      minorSegs = 10;
      majorSegs = 2;
    } else if (w >= 0.85) {
      minorSegs = 6;
      majorSegs = 1;
    }

    const o = i * 4;
    this.aMeta.array[o] = shFrac;
    this.aMeta.array[o + 1] = lagFrac;
    this.aMeta.array[o + 2] = minorSegs;
    this.aMeta.array[o + 3] = majorSegs;
  }

  end() {
    const count = this.n;
    this.inst.count = count;
    this.inst.visible = count > 0;
    if (count > 0) {
      this.inst.instanceMatrix.needsUpdate = true;
      this.inst.instanceColor.needsUpdate = true;
      this.aHp.needsUpdate = true;
      this.aMeta.needsUpdate = true;
    }
  }

  dispose() {
    if (this.inst.parent) this.inst.parent.remove(this.inst);
    this.inst.geometry.dispose();
    this.mat.dispose();
    this.inst.dispose();
  }
}
