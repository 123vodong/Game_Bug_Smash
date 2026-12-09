// units/proc.js - Procedural non-boxy 8-archetype character rig (single-draw-call aPbr
// MeshStandardMaterial + ultra-fast MeshLambertMaterial lite tier, built-in Fresnel rim,
// unified 6-socket API, toggleable stances, LOD0/LOD1 switching, and state-machine animation).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import * as THREE from 'three';
import {
  ARCHETYPE_METRICS,
  SCULPT,
  addPart,
  mergeRoleBuckets,
  registerChampionProfile,
  getChampionProfile,
  buildArchetypeGeos,
  disposeArchetypeCache,
} from './proc-archetypes.js';
import {
  createAnimState,
  updateProcAnim,
  evaluatePose,
  triggerFlinch,
  triggerFidget,
  triggerAttack,
  triggerCast,
  triggerStanceSwap,
  triggerShowcase,
} from './proc-anim.js';

export {
  ARCHETYPE_METRICS,
  SCULPT,
  addPart,
  mergeRoleBuckets,
  registerChampionProfile,
  getChampionProfile,
};

export function disposeProc() {
  disposeArchetypeCache();
}

export const BAYER_DITHER_GLSL = `#include <clipping_planes_fragment>
if (uFade < 0.995) {
  vec2 _dp = floor(mod(gl_FragCoord.xy, 4.0));
  int _dx = int(_dp.x);
  int _dy = int(_dp.y);
  float _b0 = (_dx == 0) ? 0.0 : (_dx == 1) ? 8.0 : (_dx == 2) ? 2.0 : 10.0;
  float _b1 = (_dx == 0) ? 12.0 : (_dx == 1) ? 4.0 : (_dx == 2) ? 14.0 : 6.0;
  float _b2 = (_dx == 0) ? 3.0 : (_dx == 1) ? 11.0 : (_dx == 2) ? 1.0 : 9.0;
  float _b3 = (_dx == 0) ? 15.0 : (_dx == 1) ? 7.0 : (_dx == 2) ? 13.0 : 5.0;
  float _bayer = ((_dy == 0) ? _b0 : (_dy == 1) ? _b1 : (_dy == 2) ? _b2 : _b3) + 0.5;
  if (uFade * 16.0 < _bayer) discard;
}`;

function injectPbrCore(shader, pbrUniforms) {
  shader.uniforms.uAccentColor = pbrUniforms.uAccentColor;
  shader.uniforms.uAccentEmissive = pbrUniforms.uAccentEmissive;
  shader.uniforms.uFade = pbrUniforms.uFade;
  if (!shader.vertexShader.includes('attribute vec3 aPbr')) {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 aPbr;\nvarying vec3 vPbr;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPbr = aPbr;'
      );
  }
  if (!shader.fragmentShader.includes('varying vec3 vPbr')) {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vPbr;\nuniform vec3 uAccentColor;\nuniform float uAccentEmissive;\nuniform float uFade;'
      )
      .replace('#include <clipping_planes_fragment>', BAYER_DITHER_GLSL)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = vPbr.x;'
      )
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor = vPbr.y;'
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uAccentColor * (vPbr.z * uAccentEmissive);'
      );
  }
}

function applyLiteFadePatch(mat, fadeUniform) {
  if (!mat || !mat.isMeshLambertMaterial) return mat;
  mat.customProgramCacheKey = () => 'bs-champ-lite-fade-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFade = fadeUniform;
    if (!shader.fragmentShader.includes('uniform float uFade;')) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uFade;')
        .replace('#include <clipping_planes_fragment>', BAYER_DITHER_GLSL);
    }
  };
  return mat;
}

function injectRimCore(shader, rimUniforms) {
  shader.uniforms.uRimColor = rimUniforms.uRimColor;
  shader.uniforms.uRimIntensity = rimUniforms.uRimIntensity;
  if (!shader.fragmentShader.includes('uRimIntensity')) {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimIntensity;'
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (uRimIntensity > 0.001) {
  vec3 _rimN = normalize(normal + vec3(1e-5));
  vec3 _rimV = normalize(vViewPosition + vec3(1e-5));
  float _rimF = smoothstep(0.05, 0.96, pow(max(0.0001, 1.0 - abs(dot(_rimN, _rimV))), 2.35));
  totalEmissiveRadiance += uRimColor * (_rimF * uRimIntensity);
}`
      );
  }
}

/**
 * Patch a single MeshStandardMaterial with per-vertex aPbr (roughness, metalness, accent emissive)
 * plus built-in Fresnel rim support (uRimColor, uRimIntensity) under a single shared shader program.
 * Composes safely even if an external caller assigns mat.onBeforeCompile / mat.customProgramCacheKey.
 */
export function applyPbrRimPatch(mat, uniforms) {
  if (!mat || !mat.isMeshStandardMaterial) return mat;
  const src = uniforms || {};
  const pbrUniforms = {
    uAccentColor: src.uAccentColor || { value: new THREE.Color(0x39c2ff) },
    uAccentEmissive: src.uAccentEmissive || { value: 0.72 },
    uRimColor: src.uRimColor || { value: new THREE.Color(0xffffff) },
    uRimIntensity: src.uRimIntensity || { value: 0.0 },
    uFade: src.uFade || { value: 1.0 },
  };
  mat.userData.pbrUniforms = pbrUniforms;
  mat.userData.rimUniforms = {
    uRimColor: pbrUniforms.uRimColor,
    uRimIntensity: pbrUniforms.uRimIntensity,
    uFade: pbrUniforms.uFade,
  };
  mat.userData.hasBuiltInRim = true;

  let extCompile = null;
  let extKeyFn = null;

  const composedCompile = (shader, renderer) => {
    injectPbrCore(shader, pbrUniforms);
    if (extCompile) extCompile(shader, renderer);
    if (!shader.fragmentShader.includes('uRimIntensity')) {
      injectRimCore(shader, pbrUniforms);
    }
  };

  const composedKey = () => {
    if (extKeyFn) {
      const k = extKeyFn();
      if (k && k !== 'bs-champ-rim-v1' && k !== 'bs-champ-rim-v2' && k !== 'bs-champ-pbr-rim-v1' && k !== 'bs-champ-pbr-rim-v2') {
        return `bs-champ-pbr-rim-v2:${k}`;
      }
    }
    return 'bs-champ-pbr-rim-v2';
  };

  Object.defineProperty(mat, 'onBeforeCompile', {
    configurable: true,
    enumerable: true,
    get() {
      return composedCompile;
    },
    set(fn) {
      if (typeof fn === 'function' && fn !== composedCompile) {
        extCompile = fn;
      } else if (!fn) {
        extCompile = null;
      }
    },
  });

  Object.defineProperty(mat, 'customProgramCacheKey', {
    configurable: true,
    enumerable: true,
    get() {
      return composedKey;
    },
    set(fn) {
      if (typeof fn === 'function' && fn !== composedKey) {
        extKeyFn = fn;
      } else if (!fn) {
        extKeyFn = null;
      }
    },
  });

  return mat;
}

function makeMesh(geo, material, castShadow) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = castShadow;
  m.receiveShadow = false;
  m.frustumCulled = true;
  return m;
}

/**
 * Procedural character rig with unified 6-socket contract and single-draw-call aPbr / Lambert materials.
 * Exposes: .model, .bones { head, chest, 'handslot.r', 'handslot.l', weapon_tip, feet },
 * .matPbr, .matLite, .mat (active material), .mats [matPbr, matLite], .rimUniforms,
 * setRim(), setStance(), setLite(), once(), triggerAttack(), triggerCast(), triggerFlinch(),
 * triggerFidget(), triggerShowcase(), evaluatePose(), update(), dispose().
 */
export class ProcRig {
  constructor(champId, kind, pal, variant = '', opts = null) {
    this.champId = champId || '';
    this._kindArg = kind || '';
    this._palArg = pal || null;
    this._variantArg = variant || '';
    this.lite = !!(opts && opts.lite);
    this.reducedMotion = !!(opts && opts.reducedMotion);

    const entry = buildArchetypeGeos(this.champId, this._kindArg, this._palArg, this._variantArg, this.lite);
    this._entry = entry;
    this.K = entry.K;
    this.archId = entry.archId;
    this.profile = entry.profile;
    this.pal = entry.pal;

    // Single-draw-call per-vertex PBR material + ultra-fast Lambert lite material
    this._accentCol = new THREE.Color(entry.pal.accent);
    this._emissiveIdle = Math.min(0.85, entry.pal.emissiveIdle);
    this._emissiveCast = entry.pal.emissiveCast;

    this._pbrUniforms = {
      uAccentColor: { value: this._accentCol.clone() },
      uAccentEmissive: { value: this._emissiveIdle },
      uRimColor: { value: new THREE.Color(0xffffff) },
      uRimIntensity: { value: 0.0 },
      uFade: { value: 1.0 },
    };

    this.matPbr = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: 0.65,
      emissive: new THREE.Color(0x000000),
    });
    applyPbrRimPatch(this.matPbr, this._pbrUniforms);
    this.rimUniforms = this.matPbr.userData.rimUniforms;

    this.matLite = new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: new THREE.Color(0x000000),
    });
    applyLiteFadePatch(this.matLite, this._pbrUniforms.uFade);
    this.matLite.userData.rimUniforms = this.rimUniforms;

    // Backward-compat material references; matAccent proxies per-vertex accent uniforms cleanly
    const pbrU = this._pbrUniforms;
    this.matMatte = this.matPbr;
    this.matMetal = this.matPbr;
    this.matAccent = {
      isAccentProxy: true,
      emissive: pbrU.uAccentColor.value,
      get emissiveIntensity() {
        return pbrU.uAccentEmissive.value;
      },
      set emissiveIntensity(v) {
        pbrU.uAccentEmissive.value = v;
      },
      dispose() {},
    };

    this.mat = this.lite ? this.matLite : this.matPbr;
    this.mats = [this.matPbr, this.matLite];

    const activeMat = this.mat;
    const castShadow = !this.lite;
    const K = this.K;

    // Root + Articulated Skeleton Hierarchy (feet y = 0.00, front +Z)
    this.model = new THREE.Group();
    this.hips = new THREE.Group();
    this.model.add(this.hips);

    this._meshes = []; // tracked for LOD swap (keyed descriptors)
    this._limbMeshes = {};
    const addPivot = (parent, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    const attachLimb = (pivot, slotKey, geo) => {
      if (!geo) return null;
      const m = makeMesh(geo, activeMat, castShadow);
      pivot.add(m);
      this._limbMeshes[slotKey] = m;
      this._meshes.push({ mesh: m, group: 'limbs', key: slotKey });
      return m;
    };

    // Core articulated limbs
    this.torso = addPivot(this.hips, 0, 0, 0);
    attachLimb(this.torso, 'torso', entry.limbs.torso);

    this.headG = addPivot(this.torso, 0, K.neckY, 0);
    attachLimb(this.headG, 'head', entry.limbs.head);

    this.armL = addPivot(this.torso, K.shX, K.shY, 0);
    attachLimb(this.armL, 'armL', entry.limbs.armL);
    this.forearmL = addPivot(this.armL, 0, -K.elbowY, 0);
    attachLimb(this.forearmL, 'forearmL', entry.limbs.forearmL);

    this.armR = addPivot(this.torso, -K.shX, K.shY, 0);
    attachLimb(this.armR, 'armR', entry.limbs.armR);
    this.forearmR = addPivot(this.armR, 0, -K.elbowY, 0);
    attachLimb(this.forearmR, 'forearmR', entry.limbs.forearmR);

    this.legL = addPivot(this.hips, K.hipX, K.hipY, 0);
    attachLimb(this.legL, 'legL', entry.limbs.legL);
    this.shinL = addPivot(this.legL, 0, -K.kneeY, 0);
    attachLimb(this.shinL, 'shinL', entry.limbs.shinL);

    this.legR = addPivot(this.hips, -K.hipX, K.hipY, 0);
    attachLimb(this.legR, 'legR', entry.limbs.legR);
    this.shinR = addPivot(this.legR, 0, -K.kneeY, 0);
    attachLimb(this.shinR, 'shinR', entry.limbs.shinR);

    this._limbPivots = {
      torso: this.torso,
      head: this.headG,
      armL: this.armL,
      forearmL: this.forearmL,
      armR: this.armR,
      forearmR: this.forearmR,
      legL: this.legL,
      shinL: this.shinL,
      legR: this.legR,
      shinR: this.shinR,
    };

    // Secondary archetype pivots
    const coatY = K.coatStyle === 'tail' ? K.shY - 0.14 : K.hipY + 0.06;
    const coatX = K.coatStyle === 'tail' ? 0.12 : K.waistW * 0.34;
    const coatZ = K.coatStyle === 'tail' ? -0.22 : -0.06;
    this.coatL = addPivot(this.torso, coatX, coatY, coatZ);
    this.coatR = addPivot(this.torso, -coatX, coatY, coatZ);
    this.packRig = addPivot(this.torso, 0, K.shY - 0.16, -0.26);
    this.orbitFocus = addPivot(this.torso, K.shX + 0.18, K.shY + 0.20, 0.08);
    this.chassisBase = addPivot(this.hips, 0, 0, 0);
    this.vehicle = addPivot(this.model, 0, 0, 0);

    this._secPivots = {
      coatL: this.coatL,
      coatR: this.coatR,
      packRig: this.packRig,
      orbitFocus: this.orbitFocus,
      chassisBase: this.chassisBase,
      vehicle: this.vehicle,
    };
    this._baseSecMeshes = {};
    for (const key in this._secPivots) {
      const geo = entry.secondary[key];
      if (!geo) continue;
      const m = makeMesh(geo, activeMat, castShadow);
      this._secPivots[key].add(m);
      this._baseSecMeshes[key] = m;
      this._meshes.push({ mesh: m, group: 'secondary', key });
    }

    // Unified 6-Socket Nodes (exact Phase 1 VFX contract)
    const mkNode = (name, parent, x, y, z) => {
      const n = new THREE.Object3D();
      n.name = name;
      n.position.set(x, y, z);
      parent.add(n);
      return n;
    };

    const feetNode = mkNode('feet', this.model, 0, 0.04, 0);
    const chestNode = mkNode('chest', this.torso, 0, K.shY - 0.18, 0.08);
    const headNode = mkNode('head', this.headG, 0, K.headY, 0);
    const handR = mkNode('handslot.r', this.forearmR, 0, -K.forearmLen, 0.04);
    handR.rotation.x = Math.PI / 2;
    const handL = mkNode('handslot.l', this.forearmL, 0, -K.forearmLen, 0.04);
    handL.rotation.x = Math.PI / 2;

    // Weapon sub-groups for recoil/prop animation + pre-built stance toggles
    this.weaponRGroup = new THREE.Group();
    handR.add(this.weaponRGroup);
    this.weaponLGroup = new THREE.Group();
    handL.add(this.weaponLGroup);

    const defTip = entry.stances.default.tipOffset;
    const weaponTip = mkNode('weapon_tip', this.weaponRGroup, defTip[0], defTip[1], defTip[2]);

    this.bones = {
      head: headNode,
      chest: chestNode,
      'handslot.r': handR,
      'handslot.l': handL,
      weapon_tip: weaponTip,
      feet: feetNode,
    };

    // Pre-build toggleable stance groups (zero runtime geometry rebuilds)
    this._stanceGroups = {};
    for (const stanceKey of Object.keys(entry.stances)) {
      const st = entry.stances[stanceKey];
      const rec = {
        weaponR: null,
        weaponL: null,
        backProp: null,
        secondary: {},
        tipOffset: st.tipOffset,
        accentColor: st.accentColor,
        emissiveIdle: st.emissiveIdle,
      };
      if (st.weaponR) {
        rec.weaponR = makeMesh(st.weaponR, activeMat, castShadow);
        this.weaponRGroup.add(rec.weaponR);
        this._meshes.push({ mesh: rec.weaponR, group: 'stance', stanceKey, key: 'weaponR' });
      }
      if (st.weaponL) {
        rec.weaponL = makeMesh(st.weaponL, activeMat, castShadow);
        this.weaponLGroup.add(rec.weaponL);
        this._meshes.push({ mesh: rec.weaponL, group: 'stance', stanceKey, key: 'weaponL' });
      }
      if (st.backProp) {
        rec.backProp = makeMesh(st.backProp, activeMat, castShadow);
        this.packRig.add(rec.backProp);
        this._meshes.push({ mesh: rec.backProp, group: 'stance', stanceKey, key: 'backProp' });
      }
      if (st.secondary) {
        for (const secKey in st.secondary) {
          const sgeo = st.secondary[secKey];
          if (!sgeo || !this._secPivots[secKey]) continue;
          const sm = makeMesh(sgeo, activeMat, castShadow);
          this._secPivots[secKey].add(sm);
          rec.secondary[secKey] = sm;
          this._meshes.push({ mesh: sm, group: 'stanceSec', stanceKey, key: secKey });
        }
      }
      this._stanceGroups[stanceKey] = rec;
    }

    this.hasBuiltInWeapons = !!(
      entry.stances.default.weaponR ||
      entry.stances.default.weaponL ||
      Object.keys(entry.stances).length > 1
    );

    this.stance = 'default';
    this._pendingStance = null;
    this._commitStance('default');

    // Legacy public fields + State Machine initialization
    this.mode = 'Idle';
    this.anim = createAnimState(this);
  }

  _commitStance(stanceKey) {
    const key = this._stanceGroups[stanceKey] ? stanceKey : 'default';
    this.stance = key;
    const active = this._stanceGroups[key];
    const def = this._stanceGroups.default;
    const activeHasR = !!(active.weaponR && !active.weaponR.userData._lodHidden);
    const activeHasL = !!(active.weaponL && !active.weaponL.userData._lodHidden);
    const activeHasBP = !!(active.backProp && !active.backProp.userData._lodHidden);

    for (const sk of Object.keys(this._stanceGroups)) {
      const g = this._stanceGroups[sk];
      const isAct = sk === key;
      if (g.weaponR) g.weaponR.visible = !g.weaponR.userData._lodHidden && (isAct || (sk === 'default' && !activeHasR));
      if (g.weaponL) g.weaponL.visible = !g.weaponL.userData._lodHidden && (isAct || (sk === 'default' && !activeHasL));
      if (g.backProp) g.backProp.visible = !g.backProp.userData._lodHidden && (isAct || (sk === 'default' && !activeHasBP));
      for (const secKey in g.secondary) {
        const sm = g.secondary[secKey];
        sm.visible = !sm.userData._lodHidden && isAct;
      }
    }

    // Hide base secondary mesh only if active stance supplies a visible override for that pivot
    for (const secKey in this._baseSecMeshes) {
      const bm = this._baseSecMeshes[secKey];
      const ov = active.secondary && active.secondary[secKey];
      bm.visible = !bm.userData._lodHidden && !(ov && !ov.userData._lodHidden);
    }

    const tip = active.tipOffset || def.tipOffset;
    this.bones.weapon_tip.position.set(tip[0], tip[1], tip[2]);
    this._accentCol.setHex(active.accentColor);
    this._emissiveIdle = Math.min(0.85, active.emissiveIdle);
    this._pbrUniforms.uAccentColor.value.copy(this._accentCol);
    this._pbrUniforms.uAccentEmissive.value = this._emissiveIdle;
  }

  setRim(colorHex, intensity = 0) {
    const ru = this.rimUniforms;
    if (!ru) return;
    if (colorHex !== undefined && colorHex !== null) {
      if (colorHex.isColor) ru.uRimColor.value.copy(colorHex);
      else if (typeof colorHex === 'string') ru.uRimColor.value.set(colorHex);
      else if (Number.isFinite(colorHex)) ru.uRimColor.value.setHex(colorHex);
    }
    if (Number.isFinite(intensity)) {
      ru.uRimIntensity.value = Math.max(0, intensity);
    }
  }

  setFade(alpha = 1) {
    if (this._pbrUniforms && this._pbrUniforms.uFade) {
      this._pbrUniforms.uFade.value = THREE.MathUtils.clamp(alpha, 0, 1);
    }
  }

  setStance(stanceKey, opts = null) {
    const key = this._stanceGroups[stanceKey] ? stanceKey : 'default';
    if (key === this.stance && !this._pendingStance) return;
    if (opts && opts.flourish) {
      triggerStanceSwap(this, key, opts.dur || 0.32);
    } else {
      this._pendingStance = null;
      this._commitStance(key);
    }
  }

  setLite(bool) {
    const next = !!bool;
    if (next === this.lite) return;
    this.lite = next;
    const entry = buildArchetypeGeos(this.champId, this._kindArg, this._palArg, this._variantArg, next);
    this._entry = entry;
    const mat = next ? this.matLite : this.matPbr;
    this.mat = mat;
    const castShadow = !next;

    // 1. Core limbs (lazy-create forearm/shin meshes on lite->high, hide on high->lite)
    for (const slotKey in this._limbPivots) {
      const geo = entry.limbs[slotKey];
      let mesh = this._limbMeshes[slotKey];
      if (geo) {
        if (!mesh) {
          mesh = makeMesh(geo, mat, castShadow);
          this._limbPivots[slotKey].add(mesh);
          this._limbMeshes[slotKey] = mesh;
          this._meshes.push({ mesh, group: 'limbs', key: slotKey });
        } else {
          mesh.geometry = geo;
          mesh.material = mat;
          mesh.castShadow = castShadow;
          mesh.visible = true;
        }
      } else if (mesh) {
        mesh.visible = false;
      }
    }

    // 2. Base secondary rigs
    for (const secKey in this._secPivots) {
      const geo = entry.secondary[secKey];
      let mesh = this._baseSecMeshes[secKey];
      if (geo) {
        if (!mesh) {
          mesh = makeMesh(geo, mat, castShadow);
          this._secPivots[secKey].add(mesh);
          this._baseSecMeshes[secKey] = mesh;
          this._meshes.push({ mesh, group: 'secondary', key: secKey });
        } else {
          mesh.geometry = geo;
          mesh.material = mat;
          mesh.castShadow = castShadow;
        }
        mesh.userData._lodHidden = false;
      } else if (mesh) {
        mesh.userData._lodHidden = true;
        mesh.visible = false;
      }
    }

    // 3. Stance weapons, back props, and stance-specific secondary overrides
    const stanceParents = {
      weaponR: this.weaponRGroup,
      weaponL: this.weaponLGroup,
      backProp: this.packRig,
    };
    for (const stanceKey of Object.keys(this._stanceGroups)) {
      const rec = this._stanceGroups[stanceKey];
      const st = entry.stances[stanceKey];
      if (!st) continue;
      for (const propKey of ['weaponR', 'weaponL', 'backProp']) {
        const geo = st[propKey];
        let mesh = rec[propKey];
        if (geo) {
          if (!mesh) {
            mesh = makeMesh(geo, mat, castShadow);
            stanceParents[propKey].add(mesh);
            rec[propKey] = mesh;
            this._meshes.push({ mesh, group: 'stance', stanceKey, key: propKey });
          } else {
            mesh.geometry = geo;
            mesh.material = mat;
            mesh.castShadow = castShadow;
          }
          mesh.userData._lodHidden = false;
        } else if (mesh) {
          mesh.userData._lodHidden = true;
          mesh.visible = false;
        }
      }
      for (const secKey in this._secPivots) {
        const sgeo = st.secondary && st.secondary[secKey];
        let sm = rec.secondary[secKey];
        if (sgeo) {
          if (!sm) {
            sm = makeMesh(sgeo, mat, castShadow);
            this._secPivots[secKey].add(sm);
            rec.secondary[secKey] = sm;
            this._meshes.push({ mesh: sm, group: 'stanceSec', stanceKey, key: secKey });
          } else {
            sm.geometry = sgeo;
            sm.material = mat;
            sm.castShadow = castShadow;
          }
          sm.userData._lodHidden = false;
        } else if (sm) {
          sm.userData._lodHidden = true;
          sm.visible = false;
        }
      }
    }

    this._commitStance(this.stance);
  }

  setReducedMotion(bool) {
    this.reducedMotion = !!bool;
  }

  once(kind, dur = 0.42) {
    triggerCast(this, kind, dur);
  }

  triggerAttack(family, dur = 0.34) {
    triggerAttack(this, family, dur);
  }

  triggerCast(castKindOrSlot, dur = 0.44, slot = '') {
    triggerCast(this, castKindOrSlot, dur, slot);
  }

  triggerFlinch(intensity = 1.0) {
    triggerFlinch(this, intensity);
  }

  triggerFidget(kind) {
    triggerFidget(this, kind);
  }

  triggerShowcase(poseKind, dur) {
    triggerShowcase(this, poseKind, dur);
  }

  evaluatePose(state, dt, fixedT) {
    evaluatePose(this, state, dt, fixedT);
  }

  update(dt, speed = 0, dead = false, ctx = null) {
    updateProcAnim(this, dt, speed, dead, ctx);
  }

  dispose() {
    this.matPbr.dispose();
    this.matLite.dispose();
  }
}
