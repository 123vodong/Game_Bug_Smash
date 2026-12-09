/**
 * Zero-Allocation High-Level AAA 3D VFX Pool & Scrubbable Timeline Runtime.
 *
 * Pre-allocates fixed pools of 3D shader meshes (ribbon, dome, beam, vortex, sigil,
 * smoke, solid), dynamic fractal lightning strips, dynamic ribbon trails, and 4 shared
 * InstancedMesh banks (shard, debris, box, glint) so all 36 champions stay strictly
 * within <= 45 desktop / <= 20 mobile draw calls with zero per-frame heap allocations.
 *
 * Champion Skill Usage Pattern:
 * ```js
 * k.spawnEffect({
 *   dur: 1.1,
 *   holdEnd: 0.28,
 *   hdrPeak: 2.6,
 *   onInit(ctx) {
 *     ctx.data.beam = ctx.mesh('beam', 'beam', {
 *       dark: '#082438', mid: '#1ce0ff', core: '#f4ffff', hdrBoost: 1.9,
 *     });
 *     ctx.data.sigil = ctx.mesh('sigil', 'plane', {
 *       style: 5, primary: '#1ce0ff', secondary: '#70f8ff', core: '#ffffff',
 *     });
 *     ctx.data.sparks = ctx.burstInstanced('glint', {
 *       origin: { x: 0, y: 0.6, z: 0 }, count: 16, speedMin: 2, speedMax: 5.5,
 *       delay: 0.28, life: 0.55, colorA: '#ffffff', colorB: '#1ce0ff', hdr: 2.2,
 *     });
 *     ctx.data.flock = ctx.swarmInstanced('shard', {
 *       mode: 'flock', origin: { x: 0, y: 0.8, z: 0 }, target: { x: 0, y: 0.8, z: 5 },
 *       count: 14, colorA: '#1ce0ff', colorB: '#f4ffff', hdr: 1.8,
 *     });
 *   },
 *   onUpdate(t, dt, beats, ctx) {
 *     const { beam, sigil } = ctx.data;
 *     if (sigil) {
 *       sigil.setOpacity(beats.anticipation + beats.telegraph * 0.6);
 *       sigil.setTime(t);
 *     }
 *     if (beam) {
 *       beam.setOpacity(beats.sustain);
 *       beam.setProgress(Math.min(1, beats.climax * 1.4 + beats.sustain));
 *       beam.setDissolve(beats.aftermath);
 *       beam.setHdr(beats.hdrMul);
 *       beam.setTime(t);
 *     }
 *   },
 * });
 * ```
 *
 * Available `ctx` methods inside `onInit / onUpdate / onDispose`:
 *  - `ctx.mesh(kind, geoKey, palette)`
 *      kind: 'ribbon' | 'dome' | 'beam' | 'vortex' | 'sigil' | 'smoke' | 'solid'
 *      geoKey: any key from SharedGeometryLibrary ('polarRing', 'arcRibbon',
 *              'arcRibbonWide', 'muzzleRing', 'energyDome', 'domeHalf', 'beam',
 *              'beamHelix', 'shard', 'debris', 'coneWedge', 'cageFrame', 'waveCrest',
 *              'faultSlab', 'singularityDisc', 'dropMonolith', 'box', 'cylinder',
 *              'plane', 'icosahedron', 'ring')
 *  - `ctx.lightning(palette)` -> handle with `.update(start, end, opts)`, `.setOpacity(v)`, `.setTime(t)`
 *  - `ctx.trail(palette)` -> handle with `.reset(origin)`, `.push(headPos, camPos, width)`, `.setOpacity(v)`
 *  - `ctx.burstInstanced(geoKind, opts)` -> ballistic/drag burst on 'shard' | 'debris' | 'box' | 'glint'
 *  - `ctx.swarmInstanced(geoKind, opts)` -> analytic 'orbit' | 'vortex' | 'flock' | 'arc' | 'catenary' | 'suction' | 'custom'
 *  - `ctx.rng()` / `ctx.rngRange(a, b)` -> deterministic seeded RNG bound to this effect
 *  - `ctx.data` -> reusable per-effect scratch dictionary (auto-cleared on recycle)
 *  - `ctx.cameraPos` -> current camera world position (THREE.Vector3)
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import { clamp01, evaluateFiveBeat, lerp, smoothstep } from './VfxTimeline.js';
import {
  createLightningStrip,
  createRibbonTrail,
  createSharedGeometryLibrary,
} from './VfxGeometry.js';
import {
  createEnergyDomeMaterial,
  createEnergyRibbonMaterial,
  createGroundVortexMaterial,
  createSdfSigilMaterial,
  createSoftSmokeMaterial,
  createStylizedSolidMaterial,
  createVolumetricBeamMaterial,
  isColorblindActive,
  normalizeTeamRelation,
  RELATION_NEUTRAL,
} from './VfxShaders.js';

// Effect priority tiers: lower tiers NEVER evict higher tiers in 5v5 teamfights.
export const P_AA = 0;
export const P_AMBIENT = 1;
export const P_SKILL = 2;
export const P_SPELL = 3;
export const P_ULT = 4;
export const VFX_PRIORITY = Object.freeze({
  AA: P_AA,
  AMBIENT: P_AMBIENT,
  SKILL: P_SKILL,
  SPELL: P_SPELL,
  ULT: P_ULT,
});

const IS_MOBILE_DEVICE = typeof navigator !== 'undefined'
  && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');

export function normalizeVfxPriority(val, fallback = P_SKILL) {
  if (val === undefined || val === null) return fallback;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return fallback;
    return Math.max(P_AA, Math.min(P_ULT, Math.round(val)));
  }
  const s = String(val).toLowerCase();
  if (s === 'ult' || s === 'r' || s === 'ultimate') return P_ULT;
  if (s === 'spell' || s === 'summoner') return P_SPELL;
  if (s === 'skill' || s === 'q' || s === 'w' || s === 'e') return P_SKILL;
  if (s === 'ambient' || s === 'passive' || s === 'aura') return P_AMBIENT;
  if (s === 'aa' || s === 'basic' || s === 'atk') return P_AA;
  return fallback;
}

// Module-level zero-allocation scratch math objects
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _pos2 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _side = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _scl = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _colTmp = new THREE.Color();
const _white = new THREE.Color(1, 1, 1);

function setColorUniform(u, val, fallbackHex) {
  if (!u || !u.value) return;
  if (val !== undefined && val !== null) u.value.set(val);
  else u.value.set(fallbackHex);
}

function applyMeshPalette(slot, pal, crowdMul = 1.0, cbFlag = 0.0) {
  const u = slot.mat.uniforms;
  const p = pal || {};
  const kind = slot.kind;
  const cm = crowdMul > 0 ? crowdMul : 1.0;

  if (u.uTime) u.uTime.value = 0;
  if (u.uOpacity) u.uOpacity.value = (p.opacity !== undefined ? p.opacity : 1) * cm;
  if (u.uDissolve) u.uDissolve.value = p.dissolve !== undefined ? p.dissolve : 0;
  if (u.uErode) u.uErode.value = p.erode !== undefined ? p.erode : 0;
  if (u.uProgress) u.uProgress.value = p.progress !== undefined ? p.progress : 1;
  if (u.uIntensity) u.uIntensity.value = (p.intensity !== undefined ? p.intensity : 1) * cm;
  if (u.uTeamRelation) {
    u.uTeamRelation.value = normalizeTeamRelation(
      p.teamRelation !== undefined ? p.teamRelation : p.relation,
    );
  }
  if (u.uColorblind) u.uColorblind.value = cbFlag;

  if (kind === 'ribbon') {
    slot.mat.blending = p.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending;
    setColorUniform(u.uColorOuter, p.outer ?? p.dark ?? p.base, '#0a5e78');
    setColorUniform(u.uColorMid, p.mid ?? p.primary ?? p.rim, '#22e4c8');
    setColorUniform(u.uColorHot, p.hot ?? p.core, '#f4ffea');
    u.uScrollSpeed.value = p.scrollSpeed !== undefined ? p.scrollSpeed : 2.4;
    u.uHdrBoost.value = (p.hdrBoost !== undefined ? p.hdrBoost : 1.45) * cm;
  } else if (kind === 'dome') {
    slot.mat.blending = p.additive === true ? THREE.AdditiveBlending : THREE.NormalBlending;
    setColorUniform(u.uColorBase, p.base ?? p.dark ?? p.outer, '#0b4a68');
    setColorUniform(u.uColorRim, p.rim ?? p.mid ?? p.primary, '#24e8d4');
    setColorUniform(u.uColorHot, p.hot ?? p.core, '#f0fff8');
    u.uFresnelPower.value = p.fresnelPower !== undefined ? p.fresnelPower : 2.4;
    u.uContactWidth.value = p.contactWidth !== undefined ? p.contactWidth : 0.65;
    u.uHdrBoost.value = (p.hdrBoost !== undefined ? p.hdrBoost : 1.5) * cm;
  } else if (kind === 'beam') {
    slot.mat.blending = p.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending;
    setColorUniform(u.uColorDark, p.dark ?? p.outer ?? p.base, '#062c44');
    setColorUniform(u.uColorMid, p.mid ?? p.primary ?? p.rim, '#1cd8ff');
    setColorUniform(u.uColorCore, p.core ?? p.hot, '#f4ffff');
    u.uScrollSpeed.value = p.scrollSpeed !== undefined ? p.scrollSpeed : 3.8;
    u.uContactWidth.value = p.contactWidth !== undefined ? p.contactWidth : 0.55;
    u.uHdrBoost.value = (p.hdrBoost !== undefined ? p.hdrBoost : 1.85) * cm;
  } else if (kind === 'vortex') {
    slot.mat.blending = p.additive === true ? THREE.AdditiveBlending : THREE.NormalBlending;
    setColorUniform(u.uColorOuter, p.outer ?? p.dark ?? p.base, '#064a5e');
    setColorUniform(u.uColorMid, p.mid ?? p.primary, '#16c892');
    setColorUniform(u.uColorInner, p.inner ?? p.secondary ?? p.mid, '#d8ea54');
    setColorUniform(u.uColorHot, p.hot ?? p.core, '#f6ffe4');
    u.uSwirlTwist.value = p.swirlTwist !== undefined ? p.swirlTwist : 2.6;
    u.uSpinSpeed.value = p.spinSpeed !== undefined ? p.spinSpeed : 1.6;
    u.uRadialSpeed.value = p.radialSpeed !== undefined ? p.radialSpeed : 0.45;
    u.uFlowStrength.value = p.flowStrength !== undefined ? p.flowStrength : 0.14;
    u.uScaleUV.value.set(
      p.noiseScaleU !== undefined ? p.noiseScaleU : 3.0,
      p.noiseScaleV !== undefined ? p.noiseScaleV : 1.8,
    );
    u.uFades.value.set(
      p.innerFade !== undefined ? p.innerFade : 0.08,
      p.outerFade !== undefined ? p.outerFade : 0.96,
    );
    u.uSerration.value = p.serration !== undefined ? p.serration : 0.22;
    u.uHdrBoost.value = (p.hdrBoost !== undefined ? p.hdrBoost : 1.25) * cm;
  } else if (kind === 'sigil') {
    slot.mat.blending = p.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending;
    u.uStyle.value = p.style !== undefined ? p.style : 0;
    u.uSpinDir.value = p.spinDir !== undefined ? p.spinDir : 1.0;
    setColorUniform(u.uCoreColor, p.core ?? p.hot, '#fff6dc');
    setColorUniform(u.uPrimaryColor, p.primary ?? p.mid, '#24e8d0');
    setColorUniform(u.uSecondaryColor, p.secondary ?? p.outer ?? p.dark, '#6898ff');
  } else if (kind === 'smoke') {
    slot.mat.blending = p.additive === true ? THREE.AdditiveBlending : THREE.NormalBlending;
    setColorUniform(u.uColorShadow, p.shadow ?? p.dark ?? p.outer, '#1a2030');
    setColorUniform(u.uColorLit, p.lit ?? p.mid ?? p.primary, '#6b7e98');
    u.uSoftRange.value = p.softRange !== undefined ? p.softRange : 0.85;
  } else if (kind === 'solid') {
    const isAdd = p.additive === true;
    slot.mat.blending = isAdd ? THREE.AdditiveBlending : THREE.NormalBlending;
    slot.mat.depthWrite = p.depthWrite !== undefined ? !!p.depthWrite : !isAdd;
    setColorUniform(u.uColorDark, p.dark ?? p.outer ?? p.base, '#101828');
    setColorUniform(u.uColorMid, p.mid ?? p.primary ?? p.rim, '#22a6e8');
    setColorUniform(u.uColorCore, p.core ?? p.hot, '#e8ffff');
    u.uFresnelPower.value = p.fresnelPower !== undefined ? p.fresnelPower : 2.2;
    u.uContactWidth.value = p.contactWidth !== undefined ? p.contactWidth : 0.55;
    u.uHdrBoost.value = (p.hdrBoost !== undefined ? p.hdrBoost : 1.6) * cm;
  }
}

/**
 * Creates the shared zero-allocation 3D VFX pool & timeline runtime.
 *
 * @param {THREE.Group} vfxRootGroup - Scene mount group (hidden during depth pre-pass).
 * @param {object} atlas - Texture atlas from createVfxTextureAtlas().
 * @param {object|null} depthShared - Shared depth uniforms from Renderer.
 * @param {object} [opts={}] - { mobile, lite, camera }.
 */
export function createVfxPoolRegistry(vfxRootGroup, atlas, depthShared, opts = {}) {
  const isLow = !!(opts.mobile || opts.lite || opts.lodMode === 'low');
  const useMobilePools = !!(IS_MOBILE_DEVICE && (opts.mobile || opts.lite || opts.lodMode === 'low'));
  let isLowMode = isLow;
  let particleScale = isLow ? 0.35 : (opts.lodMode === 'med' ? 0.65 : 1.0);
  let colorblindFlag = isColorblindActive() ? 1.0 : 0.0;
  let currentCrowdMul = 1.0;
  const poolGroup = new THREE.Group();
  poolGroup.name = 'vfx-kit-pool';
  if (vfxRootGroup) vfxRootGroup.add(poolGroup);

  const geoLib = createSharedGeometryLibrary();
  let cameraRef = opts.camera || null;
  const camPos = new THREE.Vector3(0, 18, 12);
  const camQuat = new THREE.Quaternion();

  let paused = false;
  let baseSeed = 1337;
  let seedSeq = 0;
  let nextEffectId = 1;

  function nextAutoSeed() {
    seedSeq += 1;
    return (baseSeed + seedSeq * 7919) | 0;
  }

  function syncCamera(cam) {
    if (cam) cameraRef = cam;
    if (cameraRef) {
      cameraRef.getWorldPosition(camPos);
      cameraRef.getWorldQuaternion(camQuat);
    }
  }

  // ---------------------------------------------------------------------------
  // 1. Pooled 3D Layer Meshes by Material Family (Desktop pools never shrink on tier drop)
  // ---------------------------------------------------------------------------
  const meshCounts = useMobilePools
    ? { ribbon: 10, dome: 6, beam: 6, vortex: 6, sigil: 8, smoke: 6, solid: 8 }
    : { ribbon: 24, dome: 14, beam: 16, vortex: 16, sigil: 20, smoke: 14, solid: 20 };

  const defaultGeoByKind = {
    ribbon: geoLib.arcRibbon,
    dome: geoLib.energyDome,
    beam: geoLib.beam,
    vortex: geoLib.polarRing,
    sigil: geoLib.plane,
    smoke: geoLib.plane,
    solid: geoLib.dropMonolith,
  };

  function makeMaterialForKind(kind) {
    switch (kind) {
      case 'ribbon': return createEnergyRibbonMaterial(atlas.noise, { depthShared });
      case 'dome': return createEnergyDomeMaterial(atlas.noise, { depthShared });
      case 'beam': return createVolumetricBeamMaterial(atlas.noise, { depthShared });
      case 'vortex': return createGroundVortexMaterial(atlas.noise, { flowTex: atlas.flowmap });
      case 'sigil': return createSdfSigilMaterial();
      case 'smoke': return createSoftSmokeMaterial(atlas.smokePuff, { depthShared });
      case 'solid':
      default:
        return createStylizedSolidMaterial(atlas.noise, { depthShared });
    }
  }

  const meshPools = {};
  const allMeshSlots = [];
  let activeMeshCount = 0;

  function releaseMeshSlot(slot) {
    if (!slot.inUse) return;
    slot.inUse = false;
    slot.ownerSlot = null;
    slot.mesh.visible = false;
    activeMeshCount = Math.max(0, activeMeshCount - 1);
  }

  const meshKinds = Object.keys(meshCounts);
  for (let k = 0; k < meshKinds.length; k += 1) {
    const kind = meshKinds[k];
    const count = meshCounts[kind];
    const list = new Array(count);
    for (let i = 0; i < count; i += 1) {
      const mat = makeMaterialForKind(kind);
      const defaultGeo = defaultGeoByKind[kind];
      const mesh = new THREE.Mesh(defaultGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      poolGroup.add(mesh);

      const slot = {
        kind,
        mesh,
        mat,
        defaultGeo,
        inUse: false,
        ownerSlot: null,
        handle: null,
      };
      slot.handle = {
        kind,
        mesh,
        mat,
        uniforms: mat.uniforms,
        setPos(x, y, z) { mesh.position.set(x, y, z); return this; },
        setRot(x, y, z) { mesh.rotation.set(x, y, z); return this; },
        setScale(x, y, z) {
          if (y === undefined) mesh.scale.set(x, x, x);
          else mesh.scale.set(x, y, z);
          return this;
        },
        setVisible(v) { mesh.visible = !!v; return this; },
        setOpacity(v) {
          const u = mat.uniforms;
          const val = v * currentCrowdMul;
          if (u.uOpacity) u.uOpacity.value = val;
          if (u.uIntensity) u.uIntensity.value = val;
          return this;
        },
        setDissolve(v) {
          const u = mat.uniforms;
          if (u.uDissolve) u.uDissolve.value = v;
          if (u.uErode) u.uErode.value = v;
          return this;
        },
        setProgress(v) {
          if (mat.uniforms.uProgress) mat.uniforms.uProgress.value = v;
          return this;
        },
        setHdr(v) {
          if (mat.uniforms.uHdrBoost) mat.uniforms.uHdrBoost.value = v * currentCrowdMul;
          return this;
        },
        setTime(t) {
          if (mat.uniforms.uTime) mat.uniforms.uTime.value = t;
          return this;
        },
        setRelation(rel) {
          if (mat.uniforms.uTeamRelation) mat.uniforms.uTeamRelation.value = normalizeTeamRelation(rel);
          if (mat.uniforms.uColorblind) mat.uniforms.uColorblind.value = colorblindFlag;
          return this;
        },
        setPalette(pal) { applyMeshPalette(slot, pal, currentCrowdMul, colorblindFlag); return this; },
        release() { releaseMeshSlot(slot); },
      };
      list[i] = slot;
      allMeshSlots.push(slot);
    }
    meshPools[kind] = list;
  }

  function borrowMesh(kind, geoKey, palette, reqPriority = P_SKILL, ownerSlot = null) {
    const list = meshPools[kind];
    if (!list) return null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      for (let i = 0; i < list.length; i += 1) {
        const slot = list[i];
        if (!slot.inUse) {
          slot.inUse = true;
          slot.ownerSlot = ownerSlot;
          activeMeshCount += 1;
          slot.mesh.geometry = (geoKey && geoLib[geoKey]) ? geoLib[geoKey] : slot.defaultGeo;
          slot.mesh.position.set(0, 0, 0);
          slot.mesh.rotation.set(0, 0, 0);
          slot.mesh.scale.set(1, 1, 1);
          slot.mesh.renderOrder = 2;
          slot.mesh.visible = true;
          applyMeshPalette(slot, palette, currentCrowdMul, colorblindFlag);
          return slot.handle;
        }
      }
      if (attempt === 0 && reqPriority > P_AA) {
        const victim = findOldestActiveEffect(reqPriority - 1, kind, null, ownerSlot);
        if (victim) {
          releaseEffectSlot(victim);
          continue;
        }
      }
      break;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 2. Pooled Dynamic Lightning Strips
  // ---------------------------------------------------------------------------
  const lightningCount = useMobilePools ? 8 : 16;
  const lightningSegs = useMobilePools ? 12 : 18;
  const lightningPool = new Array(lightningCount);
  let activeLightningCount = 0;

  function releaseLightningSlot(slot) {
    if (!slot.inUse) return;
    slot.inUse = false;
    slot.ownerSlot = null;
    slot.strip.mesh.visible = false;
    activeLightningCount = Math.max(0, activeLightningCount - 1);
  }

  for (let i = 0; i < lightningCount; i += 1) {
    const mat = createEnergyRibbonMaterial(atlas.noise, {
      depthShared,
      additive: true,
      scrollSpeed: 4.5,
      hdrBoost: 2.1,
    });
    const strip = createLightningStrip(lightningSegs, mat);
    strip.mesh.visible = false;
    strip.mesh.renderOrder = 3;
    poolGroup.add(strip.mesh);

    const tmpOpts = {
      cameraPos: camPos,
      seed: 1,
      jitter: 0.45,
      widthStart: 0.14,
      widthEnd: 0.04,
      archY: 0,
    };

    const slot = { kind: 'ribbon', strip, mat, inUse: false, ownerSlot: null, handle: null };
    slot.handle = {
      mesh: strip.mesh,
      mat,
      uniforms: mat.uniforms,
      update(start, end, lOpts) {
        const o = lOpts || {};
        tmpOpts.cameraPos = o.cameraPos || camPos;
        tmpOpts.seed = o.seed !== undefined ? o.seed : 1;
        tmpOpts.jitter = o.jitter !== undefined ? o.jitter : 0.45;
        tmpOpts.widthStart = o.widthStart !== undefined ? o.widthStart : 0.14;
        tmpOpts.widthEnd = o.widthEnd !== undefined ? o.widthEnd : 0.04;
        tmpOpts.archY = o.archY !== undefined ? o.archY : 0;
        strip.update(start, end, tmpOpts);
        return this;
      },
      setOpacity(v) { mat.uniforms.uOpacity.value = v * currentCrowdMul; return this; },
      setDissolve(v) { mat.uniforms.uDissolve.value = v; return this; },
      setHdr(v) { mat.uniforms.uHdrBoost.value = v * currentCrowdMul; return this; },
      setTime(t) { mat.uniforms.uTime.value = t; return this; },
      setVisible(v) { strip.mesh.visible = !!v; return this; },
      setRelation(rel) {
        if (mat.uniforms.uTeamRelation) mat.uniforms.uTeamRelation.value = normalizeTeamRelation(rel);
        if (mat.uniforms.uColorblind) mat.uniforms.uColorblind.value = colorblindFlag;
        return this;
      },
      setPalette(pal) { applyMeshPalette(slot, pal, currentCrowdMul, colorblindFlag); return this; },
      release() { releaseLightningSlot(slot); },
    };
    lightningPool[i] = slot;
  }

  function borrowLightning(palette, reqPriority = P_SKILL, ownerSlot = null) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      for (let i = 0; i < lightningPool.length; i += 1) {
        const slot = lightningPool[i];
        if (!slot.inUse) {
          slot.inUse = true;
          slot.ownerSlot = ownerSlot;
          activeLightningCount += 1;
          slot.strip.mesh.visible = false; // becomes visible on first update()
          applyMeshPalette(slot, palette, currentCrowdMul, colorblindFlag);
          return slot.handle;
        }
      }
      if (attempt === 0 && reqPriority > P_AA) {
        const victim = findOldestActiveEffect(reqPriority - 1, null, 'lightning', ownerSlot);
        if (victim) {
          releaseEffectSlot(victim);
          continue;
        }
      }
      break;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 3. Pooled Dynamic Ribbon Trails
  // ---------------------------------------------------------------------------
  const trailCount = useMobilePools ? 10 : 20;
  const trailPoints = useMobilePools ? 12 : 18;
  const trailPool = new Array(trailCount);
  let activeTrailCount = 0;

  function releaseTrailSlot(slot) {
    if (!slot.inUse) return;
    slot.inUse = false;
    slot.ownerSlot = null;
    slot.trail.mesh.visible = false;
    activeTrailCount = Math.max(0, activeTrailCount - 1);
  }

  for (let i = 0; i < trailCount; i += 1) {
    const mat = createEnergyRibbonMaterial(atlas.noise, {
      depthShared,
      additive: true,
      scrollSpeed: 2.8,
      hdrBoost: 1.7,
    });
    const trail = createRibbonTrail(trailPoints, mat);
    trail.mesh.visible = false;
    trail.mesh.renderOrder = 3;
    poolGroup.add(trail.mesh);

    const slot = { kind: 'ribbon', trail, mat, inUse: false, ownerSlot: null, handle: null };
    slot.handle = {
      mesh: trail.mesh,
      mat,
      uniforms: mat.uniforms,
      reset(origin) { trail.reset(origin); return this; },
      push(headPos, cameraPosArg, headWidth) {
        trail.push(headPos, cameraPosArg || camPos, headWidth !== undefined ? headWidth : 0.22);
        trail.mesh.visible = true;
        return this;
      },
      setOpacity(v) { mat.uniforms.uOpacity.value = v * currentCrowdMul; return this; },
      setDissolve(v) { mat.uniforms.uDissolve.value = v; return this; },
      setHdr(v) { mat.uniforms.uHdrBoost.value = v * currentCrowdMul; return this; },
      setTime(t) { mat.uniforms.uTime.value = t; return this; },
      setVisible(v) { trail.mesh.visible = !!v; return this; },
      setRelation(rel) {
        if (mat.uniforms.uTeamRelation) mat.uniforms.uTeamRelation.value = normalizeTeamRelation(rel);
        if (mat.uniforms.uColorblind) mat.uniforms.uColorblind.value = colorblindFlag;
        return this;
      },
      setPalette(pal) { applyMeshPalette(slot, pal, currentCrowdMul, colorblindFlag); return this; },
      release() { releaseTrailSlot(slot); },
    };
    trailPool[i] = slot;
  }

  function borrowTrail(palette, reqPriority = P_SKILL, ownerSlot = null) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      for (let i = 0; i < trailPool.length; i += 1) {
        const slot = trailPool[i];
        if (!slot.inUse) {
          slot.inUse = true;
          slot.ownerSlot = ownerSlot;
          activeTrailCount += 1;
          slot.trail.mesh.visible = false;
          applyMeshPalette(slot, palette, currentCrowdMul, colorblindFlag);
          return slot.handle;
        }
      }
      if (attempt === 0 && reqPriority > P_AA) {
        const victim = findOldestActiveEffect(reqPriority - 1, null, 'trail', ownerSlot);
        if (victim) {
          releaseEffectSlot(victim);
          continue;
        }
      }
      break;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 4. Shared Instanced Burst / Swarm Banks (4 Draw Calls Total!)
  // ---------------------------------------------------------------------------
  const bankConfigs = [
    { key: 'shard', geo: geoLib.shard, cap: useMobilePools ? 110 : 280, billboard: false, additive: false },
    { key: 'debris', geo: geoLib.debris, cap: useMobilePools ? 90 : 220, billboard: false, additive: false },
    { key: 'box', geo: geoLib.box, cap: useMobilePools ? 110 : 280, billboard: false, additive: false },
    { key: 'glint', geo: geoLib.plane, cap: useMobilePools ? 130 : 320, billboard: true, additive: true },
  ];

  const banks = {};
  const bankList = [];
  let totalBankActiveCount = 0;
  let anyBankDirty = false;

  for (let b = 0; b < bankConfigs.length; b += 1) {
    const cfg = bankConfigs[b];
    const mat = cfg.billboard
      ? new THREE.MeshBasicMaterial({
        map: atlas.starGlint,
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
      : new THREE.MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false,
      });

    const mesh = new THREE.InstancedMesh(cfg.geo, mat, cfg.cap);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = cfg.billboard ? 4 : 2;

    // Pre-allocate instanceColor and hide every slot with zero scale
    for (let i = 0; i < cfg.cap; i += 1) {
      mesh.setMatrixAt(i, _zeroMat);
      mesh.setColorAt(i, _white);
    }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.needsUpdate = true;
    }
    poolGroup.add(mesh);

    const freeStack = new Int32Array(cfg.cap);
    for (let i = 0; i < cfg.cap; i += 1) freeStack[i] = cfg.cap - 1 - i;

    const bank = {
      key: cfg.key,
      mesh,
      mat,
      cap: cfg.cap,
      billboard: cfg.billboard,
      freeStack,
      freeTop: cfg.cap,
      activeCount: 0,
      dirtyMatrix: false,
      dirtyColor: false,
    };
    banks[cfg.key] = bank;
    bankList.push(bank);
  }

  function allocBankIndices(bank, reqCount, outArr) {
    const take = Math.min(reqCount, bank.freeTop, outArr.length);
    for (let i = 0; i < take; i += 1) {
      bank.freeTop -= 1;
      outArr[i] = bank.freeStack[bank.freeTop];
    }
    bank.activeCount += take;
    totalBankActiveCount += take;
    if (bank.activeCount > 0) bank.mesh.visible = true;
    return take;
  }

  function freeBankIndices(bank, indices, count) {
    for (let i = 0; i < count; i += 1) {
      const idx = indices[i];
      bank.mesh.setMatrixAt(idx, _zeroMat);
      bank.freeStack[bank.freeTop] = idx;
      bank.freeTop += 1;
    }
    const released = Math.min(bank.activeCount, count);
    bank.activeCount -= released;
    totalBankActiveCount = Math.max(0, totalBankActiveCount - released);
    bank.dirtyMatrix = true;
    anyBankDirty = true;
    if (bank.activeCount === 0) bank.mesh.visible = false;
  }

  function flushDirtyBanks() {
    if (!anyBankDirty) return;
    for (let i = 0; i < bankList.length; i += 1) {
      const bank = bankList[i];
      if (bank.dirtyMatrix) {
        bank.mesh.instanceMatrix.needsUpdate = true;
        bank.dirtyMatrix = false;
      }
      if (bank.dirtyColor) {
        if (bank.mesh.instanceColor) bank.mesh.instanceColor.needsUpdate = true;
        bank.dirtyColor = false;
      }
    }
    anyBankDirty = false;
  }

  // ---------------------------------------------------------------------------
  // 5. Pooled Deterministic Instanced Groups (Bursts & Swarms / Catenaries)
  // ---------------------------------------------------------------------------
  const MAX_GROUPS = useMobilePools ? 40 : 96;
  const MAX_PER_GROUP = useMobilePools ? 32 : 56;
  const groupPool = new Array(MAX_GROUPS);

  function evaluateGroup(g, t) {
    const bank = g.bank;
    if (!bank || g.count <= 0) return;

    const localT = t - g.delay;
    if (localT < 0 || localT >= g.life) {
      for (let i = 0; i < g.count; i += 1) {
        bank.mesh.setMatrixAt(g.indices[i], _zeroMat);
      }
      bank.dirtyMatrix = true;
      anyBankDirty = true;
      return;
    }

    const uAll = clamp01(localT / Math.max(0.01, g.life));
    const fadeOut = 1.0 - smoothstep(0.62, 1.0, uAll);
    const fadeIn = smoothstep(0.0, 0.08, uAll);

    if (g.kind === 'burst') {
      const drag = g.drag;
      const grav = g.gravity;
      for (let i = 0; i < g.count; i += 1) {
        const idx = g.indices[i];
        const pDelay = g.p0[i];
        const pLife = g.p1[i];
        const pt = localT - pDelay;
        if (pt <= 0 || pt >= pLife) {
          bank.mesh.setMatrixAt(idx, _zeroMat);
          continue;
        }
        const pu = clamp01(pt / pLife);
        // Closed-form exponential drag + gravity (100% deterministic for scrub!)
        const effT = drag > 0.001 ? (1.0 - Math.exp(-drag * pt)) / drag : pt;
        const px = g.ox[i] + g.vx[i] * effT;
        let py = g.oy[i] + g.vy[i] * effT - 0.5 * grav * pt * pt;
        const pz = g.oz[i] + g.vz[i] * effT;
        if (g.floorClamp && py < 0.04) py = 0.04;

        const scl = g.scl[i] * (0.25 + 0.75 * smoothstep(0, 0.1, pu)) * (1.0 - smoothstep(0.55, 1.0, pu));
        _pos.set(px, py, pz);
        if (bank.billboard) {
          _quat.copy(camQuat);
        } else {
          _euler.set(g.rx[i] * pt, g.ry[i] * pt, g.rz[i] * pt);
          _quat.setFromEuler(_euler);
        }
        _scl.set(scl * g.aspectX, scl * g.aspectY, scl * g.aspectZ);
        _mat.compose(_pos, _quat, _scl);
        bank.mesh.setMatrixAt(idx, _mat);

        _colTmp.copy(g.colorA).lerp(g.colorB, pu).multiplyScalar(Math.min(2.15, g.hdr * currentCrowdMul) * (1.0 - 0.35 * pu));
        bank.mesh.setColorAt(idx, _colTmp);
      }
      bank.dirtyMatrix = true;
      bank.dirtyColor = true;
      anyBankDirty = true;
      return;
    }

    // Swarm / Catenary / Suction / Orbit / Vortex / Flock / Arc
    const mode = g.mode;
    const ox = g.origX;
    const oy = g.origY;
    const oz = g.origZ;
    const tx = g.targX;
    const ty = g.targY;
    const tz = g.targZ;

    _dir.set(tx - ox, ty - oy, tz - oz);
    const dist = Math.max(0.001, _dir.length());
    _dir.divideScalar(dist);
    _side.crossVectors(_up, _dir);
    if (_side.lengthSq() < 1e-5) _side.set(1, 0, 0);
    else _side.normalize();

    for (let i = 0; i < g.count; i += 1) {
      const idx = g.indices[i];
      const frac = g.count > 1 ? i / (g.count - 1) : 0.5;
      const phase = g.p0[i];
      const lane = g.p1[i];
      const baseScl = g.scl[i];

      let px = ox;
      let py = oy;
      let pz = oz;
      let sclMul = fadeIn * fadeOut;

      if (mode === 'suction') {
        const pull = 1.0 - smoothstep(0.0, 1.0, clamp01(uAll * 1.15 - phase * 0.15));
        const r = g.radius * (0.15 + 0.85 * pull);
        const ang = phase * Math.PI * 2 + uAll * g.speed * 3.0;
        px = ox + Math.cos(ang) * r;
        py = oy + lane * g.height * pull;
        pz = oz + Math.sin(ang) * r;
        sclMul = smoothstep(0.0, 0.12, uAll) * (0.2 + 0.8 * pull);
      } else if (mode === 'orbit') {
        const ang = phase * Math.PI * 2 + localT * g.speed;
        const r = g.radius * (0.75 + 0.25 * lane);
        px = ox + Math.cos(ang) * r;
        py = oy + Math.sin(ang * 1.5 + phase) * g.height * 0.5 + g.height * 0.5;
        pz = oz + Math.sin(ang) * r;
      } else if (mode === 'vortex') {
        const rise = (uAll * g.speed * 0.45 + phase) % 1.0;
        const ang = phase * Math.PI * 2 + localT * g.speed * 2.2 + rise * 4.2;
        const r = g.radius * (0.28 + 0.85 * rise);
        px = ox + Math.cos(ang) * r;
        py = oy + rise * g.height;
        pz = oz + Math.sin(ang) * r;
        sclMul *= Math.sin(rise * Math.PI);
      } else if (mode === 'catenary') {
        const sag = Math.sin(frac * Math.PI) * g.sag;
        const wave = Math.sin(frac * 9.0 - localT * g.speed * 4.0) * g.spread * 0.15;
        px = lerp(ox, tx, frac) + _side.x * wave;
        py = lerp(oy, ty, frac) - sag;
        pz = lerp(oz, tz, frac) + _side.z * wave;
      } else if (mode === 'arc') {
        const prog = clamp01(uAll * (0.85 + 0.3 * phase));
        const arch = Math.sin(prog * Math.PI) * g.height;
        const lat = (lane - 0.5) * g.spread * Math.sin(prog * Math.PI);
        px = lerp(ox, tx, prog) + _side.x * lat;
        py = lerp(oy, ty, prog) + arch;
        pz = lerp(oz, tz, prog) + _side.z * lat;
        sclMul = smoothstep(0.0, 0.1, prog) * (1.0 - smoothstep(0.82, 1.0, prog));
      } else {
        // Default: 'flock' curled spline murmuration from origin to target
        const prog = clamp01((uAll * 1.25) - frac * 0.28);
        const env = Math.sin(prog * Math.PI);
        const weave = Math.sin(prog * 8.0 + phase * 6.283 + localT * g.speed) * g.spread * env;
        const bob = Math.cos(prog * 6.0 + lane * 6.283) * g.height * env;
        px = lerp(ox, tx, prog) + _side.x * weave;
        py = lerp(oy, ty, prog) + bob;
        pz = lerp(oz, tz, prog) + _side.z * weave;
        sclMul = smoothstep(0.0, 0.1, prog) * (1.0 - smoothstep(0.78, 1.0, prog));
      }

      const finalScl = baseScl * sclMul;
      if (finalScl <= 0.0005) {
        bank.mesh.setMatrixAt(idx, _zeroMat);
        continue;
      }

      _pos.set(px, py, pz);
      if (bank.billboard) {
        _quat.copy(camQuat);
      } else {
        _euler.set(
          g.rx[i] * localT,
          Math.atan2(_dir.x, _dir.z) + g.ry[i] * (mode === 'catenary' ? 0 : localT),
          g.rz[i] * localT,
        );
        _quat.setFromEuler(_euler);
      }
      _scl.set(finalScl * g.aspectX, finalScl * g.aspectY, finalScl * g.aspectZ);
      _mat.compose(_pos, _quat, _scl);
      bank.mesh.setMatrixAt(idx, _mat);

      _colTmp.copy(g.colorA).lerp(g.colorB, frac).multiplyScalar(Math.min(2.15, g.hdr * currentCrowdMul));
      bank.mesh.setColorAt(idx, _colTmp);
    }
    bank.dirtyMatrix = true;
    bank.dirtyColor = true;
    anyBankDirty = true;
  }

  function releaseGroup(g) {
    if (!g.inUse) return;
    if (g.bank && g.count > 0) {
      freeBankIndices(g.bank, g.indices, g.count);
    }
    g.inUse = false;
    g.bank = null;
    g.count = 0;
  }

  for (let i = 0; i < MAX_GROUPS; i += 1) {
    const g = {
      inUse: false,
      kind: 'burst',
      mode: 'flock',
      manual: false,
      bank: null,
      count: 0,
      delay: 0,
      life: 0.6,
      drag: 1.8,
      gravity: 9.8,
      floorClamp: true,
      hdr: 1.5,
      radius: 1.5,
      height: 1.0,
      speed: 2.5,
      spread: 0.8,
      sag: 0.45,
      aspectX: 1,
      aspectY: 1,
      aspectZ: 1,
      origX: 0, origY: 0, origZ: 0,
      targX: 0, targY: 0, targZ: 1,
      colorA: new THREE.Color('#ffffff'),
      colorB: new THREE.Color('#1ce0ff'),
      indices: new Int32Array(MAX_PER_GROUP),
      ox: new Float32Array(MAX_PER_GROUP),
      oy: new Float32Array(MAX_PER_GROUP),
      oz: new Float32Array(MAX_PER_GROUP),
      vx: new Float32Array(MAX_PER_GROUP),
      vy: new Float32Array(MAX_PER_GROUP),
      vz: new Float32Array(MAX_PER_GROUP),
      rx: new Float32Array(MAX_PER_GROUP),
      ry: new Float32Array(MAX_PER_GROUP),
      rz: new Float32Array(MAX_PER_GROUP),
      scl: new Float32Array(MAX_PER_GROUP),
      p0: new Float32Array(MAX_PER_GROUP),
      p1: new Float32Array(MAX_PER_GROUP),
      handle: null,
    };

    g.handle = {
      get count() { return g.count; },
      setEndpoints(origin, target) {
        if (origin) { g.origX = origin.x || 0; g.origY = origin.y || 0; g.origZ = origin.z || 0; }
        if (target) { g.targX = target.x || 0; g.targY = target.y || 0; g.targZ = target.z || 0; }
        return this;
      },
      setOrigin(x, y, z) { g.origX = x; g.origY = y; g.origZ = z; return this; },
      setTarget(x, y, z) { g.targX = x; g.targY = y; g.targZ = z; return this; },
      setColors(cA, cB, hdr) {
        if (cA !== undefined) g.colorA.set(cA);
        if (cB !== undefined) g.colorB.set(cB);
        if (hdr !== undefined) g.hdr = hdr;
        return this;
      },
      evaluateAt(localT) {
        evaluateGroup(g, localT);
        return this;
      },
      setInstance(idxInGroup, x, y, z, rx, ry, rz, sx, sy, sz, colorHex, hdrMul) {
        if (!g.bank || idxInGroup < 0 || idxInGroup >= g.count) return this;
        const bankIdx = g.indices[idxInGroup];
        _pos2.set(x, y, z);
        if (g.bank.billboard) {
          _quat.copy(camQuat);
        } else {
          _euler.set(rx || 0, ry || 0, rz || 0);
          _quat.setFromEuler(_euler);
        }
        _scl.set(sx, sy !== undefined ? sy : sx, sz !== undefined ? sz : sx);
        _mat.compose(_pos2, _quat, _scl);
        g.bank.mesh.setMatrixAt(bankIdx, _mat);
        g.bank.dirtyMatrix = true;
        anyBankDirty = true;
        if (colorHex !== undefined && colorHex !== null) {
          const rawHdr = hdrMul !== undefined ? hdrMul : g.hdr;
          _colTmp.set(colorHex).multiplyScalar(Math.min(2.15, rawHdr * currentCrowdMul));
          g.bank.mesh.setColorAt(bankIdx, _colTmp);
          g.bank.dirtyColor = true;
        }
        return this;
      },
      release() { releaseGroup(g); },
    };

    groupPool[i] = g;
  }

  function acquireGroupSlot() {
    for (let i = 0; i < MAX_GROUPS; i += 1) {
      if (!groupPool[i].inUse) return groupPool[i];
    }
    return null;
  }

  function initBurstGroup(geoKind, opts, rngFn) {
    const bank = banks[geoKind] || banks.glint;
    const g = acquireGroupSlot();
    if (!g) return null;
    const o = opts || {};
    const rawCount = o.count !== undefined ? o.count : 14;
    const scaledCount = rawCount <= 2 ? rawCount : Math.max(2, Math.round(rawCount * particleScale));
    const req = Math.max(1, Math.min(MAX_PER_GROUP, scaledCount));
    const got = allocBankIndices(bank, req, g.indices);
    if (got <= 0) return null;

    g.inUse = true;
    g.kind = 'burst';
    g.manual = !!o.manual;
    g.bank = bank;
    g.count = got;
    g.delay = o.delay !== undefined ? o.delay : 0;
    g.life = o.life > 0.04 ? o.life : 0.65;
    g.drag = o.drag !== undefined ? o.drag : 2.2;
    g.gravity = o.gravity !== undefined ? o.gravity : (bank.billboard ? 1.8 : 9.5);
    g.floorClamp = o.floorClamp !== false;
    g.hdr = o.hdr !== undefined ? o.hdr : (bank.billboard ? 2.1 : 1.45);
    g.aspectX = o.aspectX !== undefined ? o.aspectX : 1;
    g.aspectY = o.aspectY !== undefined ? o.aspectY : 1;
    g.aspectZ = o.aspectZ !== undefined ? o.aspectZ : 1;
    g.colorA.set(o.colorA !== undefined ? o.colorA : '#ffffff');
    g.colorB.set(o.colorB !== undefined ? o.colorB : '#24e8d4');

    const orig = o.origin || o;
    const ox = orig.x || 0;
    const oy = orig.y !== undefined ? orig.y : 0.35;
    const oz = orig.z || 0;
    const spreadR = o.spreadRadius !== undefined ? o.spreadRadius : 0.25;
    const spdMin = o.speedMin !== undefined ? o.speedMin : 2.0;
    const spdMax = o.speedMax !== undefined ? o.speedMax : 6.0;
    const upMin = o.upMin !== undefined ? o.upMin : 1.2;
    const upMax = o.upMax !== undefined ? o.upMax : 4.2;
    const sclMin = o.scaleMin !== undefined ? o.scaleMin : 0.16;
    const sclMax = o.scaleMax !== undefined ? o.scaleMax : 0.36;
    const jitterDelay = o.jitterDelay !== undefined ? o.jitterDelay : 0.05;
    const dirVec = o.dir || null;
    const coneSpread = o.coneSpread !== undefined ? o.coneSpread : Math.PI * 2;

    let baseYaw = 0;
    if (dirVec) baseYaw = Math.atan2(dirVec.x || 0, dirVec.z || 1);

    for (let i = 0; i < got; i += 1) {
      const ang = dirVec
        ? baseYaw + (rngFn() - 0.5) * coneSpread
        : rngFn() * Math.PI * 2;
      const rOff = rngFn() * spreadR;
      const spd = lerp(spdMin, spdMax, rngFn());
      g.ox[i] = ox + Math.cos(ang) * rOff;
      g.oy[i] = oy + (rngFn() - 0.5) * spreadR * 0.5;
      g.oz[i] = oz + Math.sin(ang) * rOff;
      g.vx[i] = (dirVec ? Math.sin(ang) : Math.cos(ang)) * spd;
      g.vy[i] = lerp(upMin, upMax, rngFn());
      g.vz[i] = (dirVec ? Math.cos(ang) : Math.sin(ang)) * spd;
      g.rx[i] = (rngFn() - 0.5) * 14.0;
      g.ry[i] = (rngFn() - 0.5) * 14.0;
      g.rz[i] = (rngFn() - 0.5) * 14.0;
      g.scl[i] = lerp(sclMin, sclMax, rngFn());
      g.p0[i] = rngFn() * jitterDelay;
      g.p1[i] = Math.max(0.08, g.life * lerp(0.65, 1.0, rngFn()) - g.p0[i]);
    }
    return g;
  }

  function initSwarmGroup(geoKind, opts, rngFn) {
    const bank = banks[geoKind] || banks.shard;
    const g = acquireGroupSlot();
    if (!g) return null;
    const o = opts || {};
    const rawCount = o.count !== undefined ? o.count : 12;
    const scaledCount = rawCount <= 2 ? rawCount : Math.max(2, Math.round(rawCount * particleScale));
    const req = Math.max(1, Math.min(MAX_PER_GROUP, scaledCount));
    const got = allocBankIndices(bank, req, g.indices);
    if (got <= 0) return null;

    g.inUse = true;
    g.kind = 'swarm';
    g.mode = o.mode || 'flock';
    g.manual = !!o.manual || g.mode === 'custom';
    g.bank = bank;
    g.count = got;
    g.delay = o.delay !== undefined ? o.delay : 0;
    g.life = o.life > 0.04 ? o.life : 1.0;
    g.hdr = o.hdr !== undefined ? o.hdr : 1.65;
    g.radius = o.radius !== undefined ? o.radius : 1.6;
    g.height = o.height !== undefined ? o.height : 1.1;
    g.speed = o.speed !== undefined ? o.speed : 3.2;
    g.spread = o.spread !== undefined ? o.spread : 0.75;
    g.sag = o.sag !== undefined ? o.sag : 0.45;
    g.aspectX = o.aspectX !== undefined ? o.aspectX : 1;
    g.aspectY = o.aspectY !== undefined ? o.aspectY : 1;
    g.aspectZ = o.aspectZ !== undefined ? o.aspectZ : 1;
    g.colorA.set(o.colorA !== undefined ? o.colorA : '#24e8d4');
    g.colorB.set(o.colorB !== undefined ? o.colorB : '#f4ffff');

    const orig = o.origin || { x: 0, y: 0.5, z: 0 };
    const targ = o.target || { x: orig.x || 0, y: orig.y || 0.5, z: (orig.z || 0) + 3.0 };
    g.origX = orig.x || 0;
    g.origY = orig.y !== undefined ? orig.y : 0.5;
    g.origZ = orig.z || 0;
    g.targX = targ.x || 0;
    g.targY = targ.y !== undefined ? targ.y : 0.5;
    g.targZ = targ.z || 0;

    const sclMin = o.scaleMin !== undefined ? o.scaleMin : 0.18;
    const sclMax = o.scaleMax !== undefined ? o.scaleMax : 0.34;
    for (let i = 0; i < got; i += 1) {
      g.p0[i] = rngFn();
      g.p1[i] = rngFn();
      g.scl[i] = lerp(sclMin, sclMax, rngFn());
      g.rx[i] = (rngFn() - 0.5) * 6.0;
      g.ry[i] = (rngFn() - 0.5) * 6.0;
      g.rz[i] = (rngFn() - 0.5) * 6.0;
    }
    return g;
  }

  // ---------------------------------------------------------------------------
  // 6. Scrubbable Effect Timeline Runner (Pre-Allocated Slots, Priority Tiers, Zero-Alloc Scope)
  // ---------------------------------------------------------------------------
  const MAX_EFFECTS = useMobilePools ? 32 : 64;
  function resolveActiveCap(settings) {
    const low = !!(settings && (settings.lite || settings.lodMode === 'low'));
    const med = !low && !!(settings && settings.lodMode === 'med');
    const tierCap = low ? 14 : (med ? 28 : 48);
    const req = settings && Number.isFinite(settings.maxActiveVfx) && settings.maxActiveVfx > 0
      ? (settings.maxActiveVfx | 0)
      : 0;
    return Math.max(1, Math.min(MAX_EFFECTS, Math.max(tierCap, req)));
  }
  let maxActiveEffects = resolveActiveCap(opts);
  const effectSlots = new Array(MAX_EFFECTS);
  let activeEffectCount = 0;

  function computeNonLocalCrowdMul() {
    if (activeEffectCount <= 12) return 1.0;
    const crowdT = clamp01((activeEffectCount - 12) / 16);
    return 1.0 - 0.28 * crowdT; // Gently damp non-local HDR/opacity by up to ~28% under heavy 5v5 crowding
  }

  // Re-entrant zero-allocation scope trampoline for withFxScope(local, ult, x, y, fn)
  let _cbSlot = null;
  let _cbMode = 0; // 0 = onInit, 1 = onUpdate
  let _cbInitFn = null;
  let _cbT = 0;
  let _cbDt = 0;

  function _runScopedTrampoline() {
    const s = _cbSlot;
    if (!s) return;
    if (_cbMode === 0) {
      if (_cbInitFn) _cbInitFn(s.ctx);
    } else if (s.onUpdate) {
      s.onUpdate(_cbT, _cbDt, s.beats, s.ctx);
    }
  }

  function invokeSlotInit(slot, initFn, crowdMul) {
    const prevCrowd = currentCrowdMul;
    currentCrowdMul = slot.scopeLocal ? 1.0 : crowdMul;
    if (!slot.hasScope || typeof slot.scopeRunner !== 'function') {
      try {
        initFn(slot.ctx);
      } finally {
        currentCrowdMul = prevCrowd;
      }
      return;
    }
    const prevSlot = _cbSlot;
    const prevMode = _cbMode;
    const prevInit = _cbInitFn;
    _cbSlot = slot;
    _cbMode = 0;
    _cbInitFn = initFn;
    try {
      slot.scopeRunner(slot.scopeLocal, slot.scopeUlt, slot.scopeX, slot.scopeY, _runScopedTrampoline);
    } finally {
      _cbSlot = prevSlot;
      _cbMode = prevMode;
      _cbInitFn = prevInit;
      currentCrowdMul = prevCrowd;
    }
  }

  function invokeSlotUpdate(slot, t, dt, crowdMul) {
    if (!slot.onUpdate) return;
    const prevCrowd = currentCrowdMul;
    currentCrowdMul = slot.scopeLocal ? 1.0 : crowdMul;
    if (!slot.hasScope || typeof slot.scopeRunner !== 'function') {
      try {
        slot.onUpdate(t, dt, slot.beats, slot.ctx);
      } finally {
        currentCrowdMul = prevCrowd;
      }
      return;
    }
    const prevSlot = _cbSlot;
    const prevMode = _cbMode;
    const prevT = _cbT;
    const prevDt = _cbDt;
    _cbSlot = slot;
    _cbMode = 1;
    _cbT = t;
    _cbDt = dt;
    try {
      slot.scopeRunner(slot.scopeLocal, slot.scopeUlt, slot.scopeX, slot.scopeY, _runScopedTrampoline);
    } finally {
      _cbSlot = prevSlot;
      _cbMode = prevMode;
      _cbT = prevT;
      _cbDt = prevDt;
      currentCrowdMul = prevCrowd;
    }
  }

  function releaseEffectSlot(slot) {
    if (!slot.active) return;
    if (slot.onDispose) {
      slot.onDispose(slot.ctx);
    }
    for (let i = 0; i < slot.ownedMeshes.length; i += 1) {
      slot.ownedMeshes[i].release();
    }
    slot.ownedMeshes.length = 0;

    for (let i = 0; i < slot.ownedLightning.length; i += 1) {
      slot.ownedLightning[i].release();
    }
    slot.ownedLightning.length = 0;

    for (let i = 0; i < slot.ownedTrails.length; i += 1) {
      slot.ownedTrails[i].release();
    }
    slot.ownedTrails.length = 0;

    for (let i = 0; i < slot.ownedGroups.length; i += 1) {
      releaseGroup(slot.ownedGroups[i]);
    }
    slot.ownedGroups.length = 0;

    // Replace with fresh fast-mode object to avoid V8 dictionary-mode deopt from `delete data[key]`.
    slot.ctx.data = {};

    slot.active = false;
    slot.priority = P_SKILL;
    slot.hasScope = false;
    slot.scopeLocal = false;
    slot.scopeUlt = false;
    slot.scopeX = 0;
    slot.scopeY = 0;
    slot.scopeRunner = null;
    slot.scopeRelation = RELATION_NEUTRAL;
    slot.onUpdate = null;
    slot.onDispose = null;
    slot.ctx.meta = null;
    activeEffectCount = Math.max(0, activeEffectCount - 1);
  }

  for (let i = 0; i < MAX_EFFECTS; i += 1) {
    const slot = {
      active: false,
      id: 0,
      age: 0,
      dur: 1.0,
      priority: P_SKILL,
      hasScope: false,
      scopeLocal: false,
      scopeUlt: false,
      scopeX: 0,
      scopeY: 0,
      scopeRunner: null,
      scopeRelation: RELATION_NEUTRAL,
      rngState: 1,
      beatSpec: {
        dur: 1.0,
        buildupEnd: undefined,
        telegraphEnd: undefined,
        holdStart: undefined,
        holdEnd: undefined,
        climaxEnd: undefined,
        sustainEnd: undefined,
        hdrPeak: 2.6,
        instant: false,
        kind: undefined,
      },
      beats: {
        beat: 'anticipation',
        progress: 0,
        anticipation: 0,
        telegraph: 0,
        holdDip: 0,
        climax: 0,
        sustain: 0,
        aftermath: 0,
        hdrMul: 1,
        alive: true,
      },
      onUpdate: null,
      onDispose: null,
      ownedMeshes: [],
      ownedLightning: [],
      ownedTrails: [],
      ownedGroups: [],
      ctx: null,
      handle: null,
    };

    const slotRng = () => {
      slot.rngState = (slot.rngState * 1664525 + 1013904223) | 0;
      return ((slot.rngState >>> 0) % 1000000) / 1000000;
    };

    slot.ctx = {
      meta: null,
      dur: 1.0,
      priority: P_SKILL,
      relation: RELATION_NEUTRAL,
      data: {},
      cameraPos: camPos,
      rng: slotRng,
      rngRange(min, max) { return min + (max - min) * slotRng(); },
      mesh(kind, geoKey, palette) {
        const h = borrowMesh(kind, geoKey, palette, slot.priority, slot);
        if (h) slot.ownedMeshes.push(h);
        return h;
      },
      lightning(palette) {
        const h = borrowLightning(palette, slot.priority, slot);
        if (h) slot.ownedLightning.push(h);
        return h;
      },
      trail(palette) {
        const h = borrowTrail(palette, slot.priority, slot);
        if (h) slot.ownedTrails.push(h);
        return h;
      },
      burstInstanced(geoKind, bOpts) {
        const g = initBurstGroup(geoKind, bOpts, slotRng);
        if (!g) return null;
        slot.ownedGroups.push(g);
        return g.handle;
      },
      swarmInstanced(geoKind, sOpts) {
        const g = initSwarmGroup(geoKind, sOpts, slotRng);
        if (!g) return null;
        slot.ownedGroups.push(g);
        return g.handle;
      },
    };

    slot.handle = {
      get id() { return slot.id; },
      get priority() { return slot.priority; },
      isAlive() { return slot.active; },
      stop() { releaseEffectSlot(slot); },
      evaluateAt(t) {
        if (!slot.active) return;
        const clamped = t < 0 ? 0 : t > slot.dur ? slot.dur : t;
        const cm = computeNonLocalCrowdMul();
        evaluateFiveBeat(clamped, slot.beatSpec, slot.beats);
        invokeSlotUpdate(slot, clamped, 0, cm);
        const prevCrowd = currentCrowdMul;
        currentCrowdMul = slot.scopeLocal ? 1.0 : cm;
        for (let gIdx = 0; gIdx < slot.ownedGroups.length; gIdx += 1) {
          const g = slot.ownedGroups[gIdx];
          if (!g.manual) evaluateGroup(g, clamped);
        }
        currentCrowdMul = prevCrowd;
        flushDirtyBanks();
      },
    };

    effectSlots[i] = slot;
  }

  function slotOwnsResource(s, reqMeshKind, reqResource) {
    if (reqMeshKind) {
      for (let j = 0; j < s.ownedMeshes.length; j += 1) {
        if (s.ownedMeshes[j].kind === reqMeshKind) return true;
      }
      return false;
    }
    if (reqResource === 'lightning') return s.ownedLightning.length > 0;
    if (reqResource === 'trail') return s.ownedTrails.length > 0;
    return true;
  }

  function findOldestActiveEffect(maxPriority = P_ULT, reqMeshKind = null, reqResource = null, excludeSlot = null) {
    let best = null;
    let bestPrio = P_ULT + 1;
    let bestLocal = true;
    let bestProgress = -1;
    for (let i = 0; i < MAX_EFFECTS; i += 1) {
      const s = effectSlots[i];
      if (!s.active || s === excludeSlot) continue;
      if (s.priority > maxPriority) continue;
      if ((reqMeshKind || reqResource) && !slotOwnsResource(s, reqMeshKind, reqResource)) continue;
      const p = s.age / Math.max(0.05, s.dur);
      const isBetter = !best
        || s.priority < bestPrio
        || (s.priority === bestPrio && !s.scopeLocal && bestLocal)
        || (s.priority === bestPrio && s.scopeLocal === bestLocal
          && (p > bestProgress || (p === bestProgress && s.id < best.id)));
      if (isBetter) {
        best = s;
        bestPrio = s.priority;
        bestLocal = s.scopeLocal;
        bestProgress = p;
      }
    }
    return best;
  }

  function acquireEffectSlot(incomingPriority) {
    if (activeEffectCount >= maxActiveEffects) {
      const victim = findOldestActiveEffect(incomingPriority);
      if (victim) {
        releaseEffectSlot(victim);
        return victim;
      }
      // Never evict a strictly higher-priority effect (e.g., AA cannot evict Ult/Spell/Skill)
      return null;
    }
    for (let i = 0; i < MAX_EFFECTS; i += 1) {
      const s = effectSlots[i];
      if (!s.active) return s;
    }
    const victim = findOldestActiveEffect(incomingPriority);
    if (victim) releaseEffectSlot(victim);
    return victim;
  }

  function syncColorblindUniforms() {
    const nextCb = isColorblindActive() ? 1.0 : 0.0;
    if (nextCb === colorblindFlag) return;
    colorblindFlag = nextCb;
    for (let i = 0; i < allMeshSlots.length; i += 1) {
      const u = allMeshSlots[i].mat.uniforms;
      if (u && u.uColorblind) u.uColorblind.value = colorblindFlag;
    }
    for (let i = 0; i < lightningPool.length; i += 1) {
      const u = lightningPool[i].mat.uniforms;
      if (u && u.uColorblind) u.uColorblind.value = colorblindFlag;
    }
    for (let i = 0; i < trailPool.length; i += 1) {
      const u = trailPool[i].mat.uniforms;
      if (u && u.uColorblind) u.uColorblind.value = colorblindFlag;
    }
  }

  function spawnEffect(spec, scopeOpts = null) {
    if (!spec) return null;
    syncCamera(cameraRef);
    syncColorblindUniforms();

    const sc = scopeOpts || spec.scope || null;
    const isUltScope = !!(sc && sc.ult);
    const defaultPrio = isUltScope ? P_ULT : P_SKILL;
    const rawPrio = spec.priority !== undefined ? spec.priority : (sc && sc.priority !== undefined ? sc.priority : undefined);
    const priority = normalizeVfxPriority(rawPrio, defaultPrio);

    const slot = acquireEffectSlot(priority);
    if (!slot) return null;

    const dur = spec.dur > 0.03 ? spec.dur : 1.0;
    slot.active = true;
    slot.id = nextEffectId++;
    slot.age = 0;
    slot.dur = dur;
    slot.priority = priority;
    slot.rngState = (spec.seed !== undefined ? spec.seed : nextAutoSeed()) | 0;

    if (sc && typeof sc.run === 'function') {
      slot.hasScope = true;
      slot.scopeLocal = !!sc.local;
      slot.scopeUlt = isUltScope;
      slot.scopeX = Number.isFinite(sc.x) ? sc.x : 0;
      slot.scopeY = Number.isFinite(sc.y) ? sc.y : 0;
      slot.scopeRunner = sc.run;
    } else {
      slot.hasScope = false;
      slot.scopeLocal = !!(sc && sc.local);
      slot.scopeUlt = isUltScope;
      slot.scopeX = 0;
      slot.scopeY = 0;
      slot.scopeRunner = null;
    }
    const rawRel = spec.teamRelation !== undefined
      ? spec.teamRelation
      : (spec.relation !== undefined ? spec.relation : (sc && sc.relation !== undefined ? sc.relation : undefined));
    slot.scopeRelation = normalizeTeamRelation(rawRel);

    const bs = slot.beatSpec;
    const bSrc = spec.beats || spec;
    bs.dur = dur;
    bs.buildupEnd = bSrc.buildupEnd;
    bs.telegraphEnd = bSrc.telegraphEnd;
    bs.holdStart = bSrc.holdStart;
    bs.holdEnd = bSrc.holdEnd;
    bs.climaxEnd = bSrc.climaxEnd;
    bs.sustainEnd = bSrc.sustainEnd;
    bs.hdrPeak = bSrc.hdrPeak !== undefined ? bSrc.hdrPeak : 2.6;
    bs.instant = !!(bSrc.instant || spec.instant);
    bs.kind = bSrc.kind || spec.kind || undefined;

    slot.onUpdate = typeof spec.onUpdate === 'function' ? spec.onUpdate : null;
    slot.onDispose = typeof spec.onDispose === 'function' ? spec.onDispose : null;
    slot.ctx.meta = spec.meta || null;
    slot.ctx.dur = dur;
    slot.ctx.priority = priority;
    slot.ctx.relation = slot.scopeRelation;
    activeEffectCount += 1;

    const cm = computeNonLocalCrowdMul();

    if (typeof spec.onInit === 'function') {
      invokeSlotInit(slot, spec.onInit, cm);
    }

    // Immediate t=0 evaluation so frame-0 visual state is valid before next tick
    evaluateFiveBeat(0, slot.beatSpec, slot.beats);
    invokeSlotUpdate(slot, 0, 0, cm);
    const prevCrowd = currentCrowdMul;
    currentCrowdMul = slot.scopeLocal ? 1.0 : cm;
    for (let gIdx = 0; gIdx < slot.ownedGroups.length; gIdx += 1) {
      const g = slot.ownedGroups[gIdx];
      if (!g.manual) evaluateGroup(g, 0);
    }
    currentCrowdMul = prevCrowd;
    flushDirtyBanks();

    return slot.handle;
  }

  function update(dt, camera) {
    if (activeEffectCount === 0 && totalBankActiveCount === 0 && !anyBankDirty) {
      if (camera) cameraRef = camera;
      return;
    }
    syncCamera(camera);
    syncColorblindUniforms();
    if (paused) {
      flushDirtyBanks();
      return;
    }
    const step = dt > 0 ? Math.min(dt, 0.1) : 0;
    const cm = computeNonLocalCrowdMul();
    if (activeEffectCount > 0) {
      for (let i = 0; i < MAX_EFFECTS; i += 1) {
        const slot = effectSlots[i];
        if (!slot.active) continue;
        slot.age += step;
        if (slot.age >= slot.dur) {
          releaseEffectSlot(slot);
          continue;
        }
        evaluateFiveBeat(slot.age, slot.beatSpec, slot.beats);
        invokeSlotUpdate(slot, slot.age, step, cm);
        const prevCrowd = currentCrowdMul;
        currentCrowdMul = slot.scopeLocal ? 1.0 : cm;
        for (let gIdx = 0; gIdx < slot.ownedGroups.length; gIdx += 1) {
          const g = slot.ownedGroups[gIdx];
          if (!g.manual) evaluateGroup(g, slot.age);
        }
        currentCrowdMul = prevCrowd;
      }
    }
    flushDirtyBanks();
  }

  function evaluateAt(t, camera) {
    syncCamera(camera);
    syncColorblindUniforms();
    const targetT = t >= 0 ? t : 0;
    const cm = computeNonLocalCrowdMul();
    for (let i = 0; i < MAX_EFFECTS; i += 1) {
      const slot = effectSlots[i];
      if (!slot.active) continue;
      const clamped = targetT > slot.dur ? slot.dur : targetT;
      slot.age = clamped;
      evaluateFiveBeat(clamped, slot.beatSpec, slot.beats);
      invokeSlotUpdate(slot, clamped, 0, cm);
      const prevCrowd = currentCrowdMul;
      currentCrowdMul = slot.scopeLocal ? 1.0 : cm;
      for (let gIdx = 0; gIdx < slot.ownedGroups.length; gIdx += 1) {
        const g = slot.ownedGroups[gIdx];
        if (!g.manual) evaluateGroup(g, clamped);
      }
      currentCrowdMul = prevCrowd;
    }
    flushDirtyBanks();
  }

  function setPaused(flag) {
    paused = !!flag;
  }

  function setCamera(cam) {
    syncCamera(cam);
  }

  function setQuality(settings) {
    if (!settings || typeof settings !== 'object') return;
    const low = !!(settings.lite || settings.lodMode === 'low');
    isLowMode = low;
    // Update soft active cap cleanly without ever shrinking or disposing backing mesh pools.
    maxActiveEffects = resolveActiveCap(settings);
    particleScale = low ? 0.35 : (settings.lodMode === 'med' ? 0.65 : 1.0);
    while (activeEffectCount > maxActiveEffects) {
      const oldest = findOldestActiveEffect(P_ULT);
      if (!oldest) break;
      releaseEffectSlot(oldest);
    }
    flushDirtyBanks();
  }

  function seed(n) {
    baseSeed = (n | 0) || 1;
    seedSeq = 0;
  }

  function clear() {
    for (let i = 0; i < MAX_EFFECTS; i += 1) {
      if (effectSlots[i].active) releaseEffectSlot(effectSlots[i]);
    }
    for (let i = 0; i < allMeshSlots.length; i += 1) {
      releaseMeshSlot(allMeshSlots[i]);
    }
    for (let i = 0; i < lightningPool.length; i += 1) {
      releaseLightningSlot(lightningPool[i]);
    }
    for (let i = 0; i < trailPool.length; i += 1) {
      releaseTrailSlot(trailPool[i]);
    }
    for (let i = 0; i < MAX_GROUPS; i += 1) {
      releaseGroup(groupPool[i]);
    }
    flushDirtyBanks();
  }

  const _statsOut = {
    activeEffects: 0,
    activeMeshes: 0,
    activeLightning: 0,
    activeTrails: 0,
    activeInstances: 0,
    drawCallEstimate: 0,
  };

  function stats() {
    let instTotal = 0;
    let activeBanks = 0;
    for (let i = 0; i < bankList.length; i += 1) {
      instTotal += bankList[i].activeCount;
      if (bankList[i].activeCount > 0) activeBanks += 1;
    }
    _statsOut.activeEffects = activeEffectCount;
    _statsOut.activeMeshes = activeMeshCount;
    _statsOut.activeLightning = activeLightningCount;
    _statsOut.activeTrails = activeTrailCount;
    _statsOut.activeInstances = instTotal;
    _statsOut.drawCallEstimate = activeMeshCount + activeLightningCount + activeTrailCount + activeBanks;
    return _statsOut;
  }

  let disposed = false;
  let warmedUp = false;

  /**
   * Pre-compiles pooled custom VFX shaders so the first cast avoids shader-compile frame hitches.
   * Temporarily marks inactive representative meshes visible off-clip with zero opacity during
   * compile() / compileAsync() and restores exact original flags synchronously before yielding
   * so zero visual flash can appear on screen.
   */
  async function warmup(gl, camera, wOpts = {}) {
    if (disposed || !gl) return false;
    const cam = camera || cameraRef;
    if (!cam) return false;
    const force = !!(wOpts && wOpts.force);
    if (warmedUp && !force) return true;

    const lightMode = (wOpts && wOpts.light !== undefined)
      ? !!wOpts.light
      : ((wOpts && wOpts.lite !== undefined) ? !!wOpts.lite : isLowMode);
    let targetScene = (wOpts && wOpts.scene) || null;
    if (!targetScene) {
      let cur = poolGroup;
      while (cur && cur.parent) cur = cur.parent;
      targetScene = cur || poolGroup;
    }
    const compileTarget = (wOpts && wOpts.root) || poolGroup;
    const timeoutMs = Number.isFinite(wOpts && wOpts.timeoutMs)
      ? Math.max(50, wOpts.timeoutMs)
      : (lightMode ? 350 : 1200);

    // Stage one inactive representative mesh per distinct pooled shader family.
    const saved = [];
    const stageMesh = (mesh, moveOffClip = true) => {
      if (!mesh) return;
      const u = mesh.material && mesh.material.uniforms;
      const hasOpacity = !!(u && u.uOpacity);
      const hasIntensity = !!(u && u.uIntensity);
      saved.push({
        mesh,
        visible: mesh.visible,
        moved: moveOffClip,
        px: mesh.position.x,
        py: mesh.position.y,
        pz: mesh.position.z,
        hasOpacity,
        opacity: hasOpacity ? u.uOpacity.value : 1,
        hasIntensity,
        intensity: hasIntensity ? u.uIntensity.value : 1,
      });
      mesh.visible = true;
      if (moveOffClip) mesh.position.set(0, -1000, 0);
      if (hasOpacity) u.uOpacity.value = 0;
      if (hasIntensity) u.uIntensity.value = 0;
    };

    // Warm ALL pooled shader families including lightningPool, trailPool, and instanced banks
    // on every quality tier so zero first-cast shader compile stalls can occur in combat.
    for (let k = 0; k < meshKinds.length; k += 1) {
      const list = meshPools[meshKinds[k]];
      if (!list || !list.length) continue;
      for (let i = 0; i < list.length; i += 1) {
        if (!list[i].inUse) {
          stageMesh(list[i].mesh, true);
          break;
        }
      }
    }
    for (let i = 0; i < lightningPool.length; i += 1) {
      if (!lightningPool[i].inUse) {
        stageMesh(lightningPool[i].strip.mesh, true);
        break;
      }
    }
    for (let i = 0; i < trailPool.length; i += 1) {
      if (!trailPool[i].inUse) {
        stageMesh(trailPool[i].trail.mesh, true);
        break;
      }
    }
    for (let i = 0; i < bankList.length; i += 1) {
      if (bankList[i].activeCount === 0) {
        stageMesh(bankList[i].mesh, false);
      }
    }

    const prevPoolVis = poolGroup.visible;
    const prevTargetVis = compileTarget.visible;
    poolGroup.visible = true;
    compileTarget.visible = true;

    let compilePromise = null;
    let ok = false;
    try {
      if (typeof gl.compileAsync === 'function') {
        compilePromise = gl.compileAsync(compileTarget, cam, targetScene);
        ok = true;
      } else if (typeof gl.compile === 'function') {
        gl.compile(compileTarget, cam, targetScene);
        ok = true;
      }
    } catch (err) {
      console.warn('[VfxPool] shader warmup skipped:', err);
      ok = false;
    } finally {
      // Restore exact original state synchronously (r160 compileAsync runs compile() before returning).
      for (let i = 0; i < saved.length; i += 1) {
        const s = saved[i];
        s.mesh.visible = s.visible;
        if (s.moved) s.mesh.position.set(s.px, s.py, s.pz);
        const u = s.mesh.material && s.mesh.material.uniforms;
        if (s.hasOpacity && u && u.uOpacity) u.uOpacity.value = s.opacity;
        if (s.hasIntensity && u && u.uIntensity) u.uIntensity.value = s.intensity;
      }
      poolGroup.visible = prevPoolVis;
      compileTarget.visible = prevTargetVis;
    }

    if (compilePromise && typeof compilePromise.then === 'function') {
      let timer = null;
      try {
        await Promise.race([
          compilePromise.catch((err) => {
            console.warn('[VfxPool] async shader warmup failed:', err);
            ok = false;
          }),
          new Promise((resolve) => {
            timer = setTimeout(resolve, timeoutMs);
          }),
        ]);
      } finally {
        if (timer !== null) clearTimeout(timer);
      }
    }

    if (ok && !disposed) warmedUp = true;
    return ok;
  }

  function dispose() {
    disposed = true;
    warmedUp = false;
    clear();
    for (let i = 0; i < allMeshSlots.length; i += 1) {
      allMeshSlots[i].mat.dispose();
    }
    for (let i = 0; i < lightningPool.length; i += 1) {
      lightningPool[i].strip.dispose();
      lightningPool[i].mat.dispose();
    }
    for (let i = 0; i < trailPool.length; i += 1) {
      trailPool[i].trail.dispose();
      trailPool[i].mat.dispose();
    }
    for (let i = 0; i < bankList.length; i += 1) {
      bankList[i].mesh.dispose();
      bankList[i].mat.dispose();
    }
    geoLib.dispose();
    if (poolGroup.parent) poolGroup.parent.remove(poolGroup);
  }

  return {
    poolGroup,
    geoLib,
    PRIORITY: VFX_PRIORITY,
    spawnEffect,
    borrowMesh,
    borrowLightning,
    borrowTrail,
    update,
    evaluateAt,
    setPaused,
    setCamera,
    setQuality,
    seed,
    clear,
    warmup,
    stats,
    dispose,
  };
}
