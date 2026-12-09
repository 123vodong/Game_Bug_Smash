// Pooled, zero-allocation 3D battlefield & combat-feel VFX controller:
//   1. Melee weapon ribbon trails tracking live weapon_tip bones (fixed 6-slot pool)
//   2. Single-draw-call instanced ground scorch / cracked-circuit decals (ring buffer max 16)
//   3. State-derived fountain data-heal particle stream (zero extra packets/draw calls)
//   4. Single-draw-call instanced 3D last-hit gold coin parabolic arcs (cap 24)
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import { createRibbonTrail } from './vfx-kit/VfxGeometry.js';
import { createEnergyRibbonMaterial, createScorchDecalMaterial } from './vfx-kit/VfxShaders.js';
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { FOUNTAIN } from '../../../shared/moba/map.js';
import { FOUNTAIN_RADIUS } from '../../../shared/moba/rules.js';
import { AudioManager } from '../../core/AudioManager.js';

const S = 0.01;
const MAX_WEAPON_TRAILS = 6;
const MAX_DECALS = 16;
const MAX_RIPPLES = 8;
const MAX_COINS = 24;
const RIVER_WATER_Y = -0.075; // sits cleanly over ground.js WATER_Y (-0.09)
const MAX_FOUNTAIN_ENTRIES = 10;
const TRAIL_POINTS = 14;
const TRAIL_ACTIVE_DUR = 0.24;
const TRAIL_TOTAL_DUR = 0.34;
const TRAIL_TELEPORT_SQ = 4.0; // > 200 sim px single-frame jump stops ribbon stretch

const HEAVY_MELEE = new Set(['stack', 'guard', 'lex', 'roadmap', 'ledger', 'em', 'dev']);
const SWEEP_MELEE = new Set(['cleaner', 'growth', 'oncall']);
const STANCE_COL = { main: 0x5c7cfa, hotfix: 0xff4f8b, feature: 0x39ff9a, mop: 0x39c2ff, bucket: 0xffd23f };
const FLAIR_C2 = {
  stack: 0xb7ff9a, zero: 0x2b1a4a, guard: 0xffd23f, cleaner: 0xffffff, courier: 0xffffff,
  dev: 0x39ff9a, sprint: 0xfff2a8, oncall: 0xffffff, lex: 0xffe08a, closer: 0xffd23f,
  growth: 0x7ee07e, ledger: 0xf4e04d, roadmap: 0xfff1a8, recruiter: 0xff9ec7, em: 0xe8e8e8,
  cabler: 0xffe14d,
};

const fin = (a, b) => Number.isFinite(a) && Number.isFinite(b);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function baseWidthFor(champId) {
  if (HEAVY_MELEE.has(champId)) return 0.30;
  if (SWEEP_MELEE.has(champId)) return 0.26;
  return 0.21;
}

export function createBattlefieldFx({
  THREE,
  root,
  atlas,
  parts,
  sh,
  SH,
  units,
  source,
  ent,
  isNearCam,
  terrainHeight,
  rng,
  rnd,
  quality,
} = {}) {
  const rand = typeof rng === 'function' ? rng : Math.random;
  const randRange = typeof rnd === 'function'
    ? rnd
    : (a = 1, b) => (b === undefined ? rand() * a : a + rand() * (b - a));
  const noiseTex = atlas && atlas.noise ? atlas.noise : null;
  const nearCam = typeof isNearCam === 'function' ? isNearCam : () => true;
  const lookupEnt = typeof ent === 'function'
    ? ent
    : (id) => {
      const st = source && typeof source.state === 'function' ? source.state() : null;
      if (!st || id == null) return null;
      return (st.champions && st.champions.get(id))
        || (st.units && st.units.get(id))
        || (st.structures && st.structures.get(id))
        || null;
    };

  let tier = 'high'; // 'high' | 'med' | 'low'
  let reducedMotion = false;
  let disposed = false;
  let elapsed = 0;

  let trailCap = MAX_WEAPON_TRAILS;
  let decalCap = MAX_DECALS;
  let rippleCap = MAX_RIPPLES;
  let coinCap = MAX_COINS;

  const bfGroup = new THREE.Group();
  bfGroup.name = 'fx-battlefield';
  if (root) root.add(bfGroup);

  // Module-instance pre-allocated scratch math objects (zero per-frame heap alloc)
  const _tipPos = new THREE.Vector3();
  const _coinEnd = new THREE.Vector3();
  const _coinPos = new THREE.Vector3();
  const _coinScl = new THREE.Vector3();
  const _coinQuat = new THREE.Quaternion();
  const _coinEuler = new THREE.Euler();
  const _coinMat = new THREE.Matrix4();
  const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const _tmpCol = new THREE.Color();
  const _darkCol = new THREE.Color();
  const _hotCol = new THREE.Color();
  const _camFallback = new THREE.Vector3(30, 18, 42);

  // ---------------------------------------------------------------------------
  // 1. Pooled Melee Weapon Ribbon Trails (fixed 6 geometries + 6 materials)
  // ---------------------------------------------------------------------------
  const trailSlots = new Array(MAX_WEAPON_TRAILS);
  const attackerSwingSign = new Map();
  let trailSeq = 0;
  for (let i = 0; i < MAX_WEAPON_TRAILS; i += 1) {
    const mat = createEnergyRibbonMaterial(noiseTex, {
      additive: true,
      scrollSpeed: 3.2,
      hdrBoost: 1.65,
    });
    const trail = createRibbonTrail(TRAIL_POINTS, mat);
    trail.mesh.visible = false;
    trail.mesh.renderOrder = 4;
    bfGroup.add(trail.mesh);
    trailSlots[i] = {
      trail,
      mat,
      active: false,
      stopped: false,
      critBoosted: false,
      attackerId: null,
      age: 0,
      fadeAge: 0,
      baseWidth: 0.24,
      seq: 0,
      lastTip: new THREE.Vector3(),
      useArcFallback: false,
      arcBaseAng: 0,
      arcSwingDir: 1,
      arcRadius: 1.0,
      arcHeight: 0.88,
      arcCx: 0,
      arcCz: 0,
    };
  }

  function sampleGroundY(wx, wz) {
    if (typeof terrainHeight !== 'function') return 0;
    const h = terrainHeight(wx, wz, source && source.world ? source.world : null);
    return Number.isFinite(h) ? h : 0;
  }

  function resolveWeaponTip(attackerId, out) {
    if (units && typeof units.getSocketWorldPos === 'function') {
      if (units.getSocketWorldPos(attackerId, 'weapon_tip', out)) return 2;
    }
    const e = lookupEnt(attackerId);
    if (!e || e.dead || !fin(e.x, e.y)) return 0;
    const wx = e.x * S;
    const wz = e.y * S;
    out.set(wx, sampleGroundY(wx, wz) + 0.88, wz);
    return 1;
  }

  function evalFallbackArc(slot, e, u, out) {
    const wx = e && fin(e.x, e.y) ? e.x * S : slot.arcCx;
    const wz = e && fin(e.x, e.y) ? e.y * S : slot.arcCz;
    slot.arcCx = wx;
    slot.arcCz = wz;
    const gy = sampleGroundY(wx, wz);
    // Ease-out slash sweep across ~135 deg around the facing vector
    const eased = 1 - (1 - u) * (1 - u);
    const halfSpan = 1.18;
    const ang = slot.arcBaseAng + slot.arcSwingDir * (-halfSpan + 2 * halfSpan * eased);
    const lift = Math.sin(u * Math.PI) * 0.14;
    out.set(
      wx + Math.cos(ang) * slot.arcRadius,
      gy + slot.arcHeight + lift,
      wz + Math.sin(ang) * slot.arcRadius,
    );
  }

  function applyTrailPalette(slot, champId, stance, isCrit) {
    const def = champId ? CHAMPIONS[champId] : null;
    const midHex = isCrit
      ? 0xff5500
      : ((stance && STANCE_COL[stance]) || (def && Number.isFinite(def.color) ? def.color : 0x39c2ff));
    const hotHex = isCrit
      ? 0xfff4c2
      : ((champId === 'dev' && stance) ? 0xffffff : (FLAIR_C2[champId] ?? 0xffffff));
    _tmpCol.setHex(midHex);
    _darkCol.copy(_tmpCol).multiplyScalar(0.25);
    _hotCol.setHex(hotHex);
    const u = slot.mat.uniforms;
    u.uColorOuter.value.copy(_darkCol);
    u.uColorMid.value.copy(_tmpCol);
    u.uColorHot.value.copy(_hotCol);
    u.uHdrBoost.value = isCrit ? 2.1 : 1.65;
    u.uOpacity.value = 1.0;
    u.uDissolve.value = 0.0;
    u.uTime.value = 0.0;
  }

  function onMeleeAttack(attackerId, champId, stance = '', isCrit = false, targetX = NaN, targetY = NaN) {
    if (disposed || reducedMotion || trailCap <= 0 || attackerId == null) return;
    const tipMode = resolveWeaponTip(attackerId, _tipPos);
    if (!tipMode) return;

    let chosen = null;
    let oldest = null;
    for (let i = 0; i < trailCap; i += 1) {
      const s = trailSlots[i];
      if (s.active && s.attackerId === attackerId) {
        chosen = s;
        break;
      }
      if (!s.active && !chosen) {
        chosen = s;
      }
      if (!oldest || s.seq < oldest.seq) {
        oldest = s;
      }
    }
    if (!chosen) chosen = oldest;
    if (!chosen) return;

    trailSeq += 1;
    chosen.active = true;
    chosen.stopped = false;
    chosen.critBoosted = !!isCrit;
    chosen.attackerId = attackerId;
    chosen.age = 0;
    chosen.fadeAge = 0;
    chosen.baseWidth = baseWidthFor(champId) * (isCrit ? 1.35 : 1.0);
    chosen.seq = trailSeq;
    chosen.useArcFallback = tipMode === 1;
    if (chosen.useArcFallback) {
      const e = lookupEnt(attackerId);
      let baseAng = 0;
      if (e && fin(e.x, e.y) && fin(targetX, targetY) && (Math.abs(targetX - e.x) > 1 || Math.abs(targetY - e.y) > 1)) {
        baseAng = Math.atan2(targetY - e.y, targetX - e.x);
      } else if (e && Number.isFinite(e.facing)) {
        baseAng = e.facing;
      } else if (e && Number.isFinite(e.ang)) {
        baseAng = e.ang;
      }
      const prevDir = attackerSwingSign.get(attackerId) || 1;
      const nextDir = -prevDir;
      if (attackerSwingSign.size > 48) attackerSwingSign.clear();
      attackerSwingSign.set(attackerId, nextDir);
      chosen.arcBaseAng = baseAng;
      chosen.arcSwingDir = nextDir;
      chosen.arcRadius = (HEAVY_MELEE.has(champId) ? 1.18 : (SWEEP_MELEE.has(champId) ? 1.28 : 0.96)) * (isCrit ? 1.12 : 1.0);
      chosen.arcHeight = HEAVY_MELEE.has(champId) ? 0.95 : 0.85;
      chosen.arcCx = e && fin(e.x, e.y) ? e.x * S : _tipPos.x;
      chosen.arcCz = e && fin(e.x, e.y) ? e.y * S : _tipPos.z;
      evalFallbackArc(chosen, e, 0, _tipPos);
    }
    chosen.lastTip.copy(_tipPos);
    chosen.trail.reset(_tipPos);
    applyTrailPalette(chosen, champId, stance, isCrit);
    chosen.trail.mesh.visible = true;
  }

  function boostMeleeTrailCrit(attackerId) {
    if (disposed || reducedMotion || trailCap <= 0 || attackerId == null) return;
    for (let i = 0; i < trailCap; i += 1) {
      const s = trailSlots[i];
      if (!s.active || s.attackerId !== attackerId || s.critBoosted || s.age > 0.14) continue;
      s.critBoosted = true;
      s.baseWidth *= 1.35;
      const u = s.mat.uniforms;
      u.uColorOuter.value.setHex(0x4d1200);
      u.uColorMid.value.setHex(0xff5500);
      u.uColorHot.value.setHex(0xfff4c2);
      u.uHdrBoost.value = 2.1;
      break;
    }
  }

  function stepWeaponTrails(dt, camPos) {
    const cam = camPos || _camFallback;
    for (let i = 0; i < MAX_WEAPON_TRAILS; i += 1) {
      const s = trailSlots[i];
      if (!s.active) continue;
      if (i >= trailCap || reducedMotion) {
        s.active = false;
        s.trail.mesh.visible = false;
        continue;
      }

      s.age += dt;
      const u = s.mat.uniforms;
      u.uTime.value = s.age;

      if (s.stopped) {
        s.fadeAge += dt;
        const f = clamp(s.fadeAge / 0.06, 0, 1);
        u.uOpacity.value = 1.0 - f;
        u.uDissolve.value = f * 0.88;
        if (f >= 1.0) {
          s.active = false;
          s.trail.mesh.visible = false;
        }
        continue;
      }

      if (s.age <= TRAIL_ACTIVE_DUR) {
        const entObj = lookupEnt(s.attackerId);
        let ok = false;
        if (entObj && !entObj.dead) {
          if (s.useArcFallback) {
            evalFallbackArc(s, entObj, clamp(s.age / TRAIL_ACTIVE_DUR, 0, 1), _tipPos);
            ok = true;
          } else {
            ok = !!resolveWeaponTip(s.attackerId, _tipPos);
          }
        }
        if (!ok || _tipPos.distanceToSquared(s.lastTip) > TRAIL_TELEPORT_SQ) {
          s.stopped = true;
          s.fadeAge = 0;
          continue;
        }
        s.lastTip.copy(_tipPos);
        const w = s.baseWidth * Math.sin((s.age / TRAIL_ACTIVE_DUR) * Math.PI);
        s.trail.push(_tipPos, cam, Math.max(0.02, w));
        u.uOpacity.value = 1.0;
        u.uDissolve.value = 0.0;
      } else if (s.age < TRAIL_TOTAL_DUR) {
        const f = clamp((s.age - TRAIL_ACTIVE_DUR) / (TRAIL_TOTAL_DUR - TRAIL_ACTIVE_DUR), 0, 1);
        u.uOpacity.value = 1.0 - f;
        u.uDissolve.value = f * 0.88;
      } else {
        s.active = false;
        s.trail.mesh.visible = false;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 2. Pooled Ground Scorch / Cracked-Circuit Decals (1 Draw Call, Ring Cap 16)
  // ---------------------------------------------------------------------------
  const decalPlane = new THREE.PlaneGeometry(2, 2);
  decalPlane.rotateX(-Math.PI / 2);
  const decalGeo = new THREE.InstancedBufferGeometry();
  decalGeo.copy(decalPlane);
  decalPlane.dispose();

  const decalT = new Float32Array(MAX_DECALS * 4);
  const decalS = new Float32Array(MAX_DECALS * 4);
  const decalG = new Float32Array(MAX_DECALS * 4);
  const attrT = new THREE.InstancedBufferAttribute(decalT, 4).setUsage(THREE.DynamicDrawUsage);
  const attrS = new THREE.InstancedBufferAttribute(decalS, 4).setUsage(THREE.DynamicDrawUsage);
  const attrG = new THREE.InstancedBufferAttribute(decalG, 4).setUsage(THREE.DynamicDrawUsage);
  decalGeo.setAttribute('iTransform', attrT);
  decalGeo.setAttribute('iState', attrS);
  decalGeo.setAttribute('iGlow', attrG);
  decalGeo.instanceCount = 0;

  const decalMat = createScorchDecalMaterial(noiseTex, { lowQuality: false, reducedMotion: false });
  const decalMesh = new THREE.Mesh(decalGeo, decalMat);
  decalMesh.name = 'fx-scorch-decals';
  decalMesh.frustumCulled = false;
  decalMesh.visible = false;
  decalMesh.renderOrder = 3;
  bfGroup.add(decalMesh);

  const decalSlots = new Array(MAX_DECALS);
  for (let i = 0; i < MAX_DECALS; i += 1) {
    decalSlots[i] = {
      active: false,
      wx: 0,
      wy: 0.042,
      wz: 0,
      radius: 1.5,
      age: 0,
      dur: 6.5,
      rot: 0,
      styleId: 0,
      seed: 0,
      r: 1,
      g: 0.6,
      b: 0.2,
      op: 0.92,
    };
  }
  let decalCursor = 0;
  let activeDecalCount = 0;
  const ultDedup = new Map(); // bounded <= 16 entries

  // ---------------------------------------------------------------------------
  // 2b. Pooled River Wet-Steam / Water-Ripple Decals (1 Draw Call, Cap 8)
  // ---------------------------------------------------------------------------
  const ripplePlane = new THREE.PlaneGeometry(2, 2);
  ripplePlane.rotateX(-Math.PI / 2);
  const rippleGeo = new THREE.InstancedBufferGeometry();
  rippleGeo.copy(ripplePlane);
  ripplePlane.dispose();

  const rippleT = new Float32Array(MAX_RIPPLES * 4);
  const rippleS = new Float32Array(MAX_RIPPLES * 4);
  const rippleC = new Float32Array(MAX_RIPPLES * 4);
  const attrRT = new THREE.InstancedBufferAttribute(rippleT, 4).setUsage(THREE.DynamicDrawUsage);
  const attrRS = new THREE.InstancedBufferAttribute(rippleS, 4).setUsage(THREE.DynamicDrawUsage);
  const attrRC = new THREE.InstancedBufferAttribute(rippleC, 4).setUsage(THREE.DynamicDrawUsage);
  rippleGeo.setAttribute('iTransform', attrRT);
  rippleGeo.setAttribute('iState', attrRS);
  rippleGeo.setAttribute('iTint', attrRC);
  rippleGeo.instanceCount = 0;

  const rippleMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLow: { value: 0 },
      uReducedMotion: { value: 0 },
    },
    vertexShader: `
      attribute vec4 iTransform;
      attribute vec4 iState;
      attribute vec4 iTint;
      varying vec2 vLocal;
      varying vec4 vState;
      varying vec4 vTint;
      void main() {
        vLocal = position.xz;
        vState = iState;
        vTint = iTint;
        float ca = cos(iState.y);
        float sa = sin(iState.y);
        vec2 p = vec2(position.x * ca - position.z * sa, position.x * sa + position.z * ca) * iTransform.w;
        vec3 wp = vec3(iTransform.x + p.x, iTransform.y, iTransform.z + p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uLow;
      uniform float uReducedMotion;
      varying vec2 vLocal;
      varying vec4 vState;
      varying vec4 vTint;
      void main() {
        float life = clamp(vState.x, 0.0, 1.0);
        float r = length(vLocal);
        if (r > 1.0) discard;
        float waveSpd = mix(1.0, 0.35, uReducedMotion);
        float front1 = mix(0.12, 0.96, pow(life, 0.72));
        float front2 = mix(0.04, 0.78, pow(clamp(life * 1.15 - 0.12, 0.0, 1.0), 0.78));
        float w1 = exp(-pow((r - front1) / 0.055, 2.0));
        float w2 = exp(-pow((r - front2) / 0.045, 2.0)) * 0.72;
        float foam = (1.0 - smoothstep(0.0, 0.48, r)) * (1.0 - smoothstep(0.15, 0.75, life)) * 0.42;
        float caustic = 0.0;
        if (uLow < 0.5) {
          float ang = atan(vLocal.y, vLocal.x + 0.0001);
          caustic = (0.5 + 0.5 * sin(ang * 7.0 + uTime * 3.0 * waveSpd + vState.w)) * w1 * 0.25;
        }
        float edgeMask = 1.0 - smoothstep(0.84, 1.0, r);
        float fade = smoothstep(0.0, 0.07, life) * (1.0 - smoothstep(0.55, 1.0, life));
        float intensity = (w1 + w2 + foam + caustic) * edgeMask * fade;
        if (intensity < 0.01) discard;
        vec3 baseWater = vec3(0.58, 0.92, 1.0);
        vec3 col = mix(baseWater, vTint.rgb, 0.34) * (1.05 + w1 * 0.45);
        gl_FragColor = vec4(col, clamp(intensity * vTint.a, 0.0, 0.88));
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const rippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
  rippleMesh.name = 'fx-river-ripples';
  rippleMesh.frustumCulled = false;
  rippleMesh.visible = false;
  rippleMesh.renderOrder = 3;
  bfGroup.add(rippleMesh);

  const rippleSlots = new Array(MAX_RIPPLES);
  for (let i = 0; i < MAX_RIPPLES; i += 1) {
    rippleSlots[i] = {
      active: false, wx: 0, wy: RIVER_WATER_Y, wz: 0,
      radius: 1.8, age: 0, dur: 1.65, rot: 0, seed: 0,
      r: 0.55, g: 0.92, b: 1.0, op: 0.78,
    };
  }
  let rippleCursor = 0;
  let activeRippleCount = 0;

  function spawnRiverRipple(wx, wz, radiusWorld, colorHex, styleId) {
    const cap = Math.max(1, rippleCap);
    const idx = rippleCursor % cap;
    rippleCursor = (idx + 1) % cap;
    const slot = rippleSlots[idx];
    _tmpCol.set(Number.isFinite(colorHex) ? colorHex : 0x56d8ff);
    slot.active = true;
    slot.wx = wx;
    slot.wy = RIVER_WATER_Y;
    slot.wz = wz;
    slot.radius = clamp((Number.isFinite(radiusWorld) ? radiusWorld : 1.6) * 1.25, 1.1, 5.2);
    slot.age = 0;
    slot.dur = styleId === 2 ? 2.15 : (styleId === 1 ? 1.85 : 1.5);
    slot.rot = randRange(0, Math.PI * 2);
    slot.seed = randRange(0, 100);
    slot.r = _tmpCol.r;
    slot.g = _tmpCol.g;
    slot.b = _tmpCol.b;
    slot.op = styleId >= 1 ? 0.84 : 0.72;
    if (parts) {
      const puffs = reducedMotion ? 2 : (tier === 'low' ? 3 : (styleId >= 1 ? 7 : 5));
      for (let i = 0; i < puffs; i += 1) {
        const a = randRange(0, Math.PI * 2);
        const rr = randRange(0.12, slot.radius * 0.42);
        parts.puff(
          wx + Math.cos(a) * rr,
          RIVER_WATER_Y + 0.08,
          wz + Math.sin(a) * rr,
          Math.cos(a) * randRange(0.35, 0.95),
          randRange(1.15, 2.2),
          Math.sin(a) * randRange(0.35, 0.95),
          randRange(0.62, 1.05),
          randRange(0.28, 0.56),
          0xdaf6ff,
          0.42,
          -0.4,
          0.95,
        );
      }
    }
    return true;
  }

  function stepRipples(dt) {
    rippleMat.uniforms.uTime.value = elapsed;
    let count = 0;
    for (let i = 0; i < MAX_RIPPLES; i += 1) {
      const s = rippleSlots[i];
      if (!s.active) continue;
      if (i >= rippleCap) {
        s.active = false;
        continue;
      }
      s.age += dt;
      if (s.age >= s.dur) {
        s.active = false;
        continue;
      }
      const k = count * 4;
      rippleT[k + 0] = s.wx;
      rippleT[k + 1] = s.wy;
      rippleT[k + 2] = s.wz;
      rippleT[k + 3] = s.radius;
      rippleS[k + 0] = clamp(s.age / Math.max(0.1, s.dur), 0, 1);
      rippleS[k + 1] = s.rot;
      rippleS[k + 2] = 0;
      rippleS[k + 3] = s.seed;
      rippleC[k + 0] = s.r;
      rippleC[k + 1] = s.g;
      rippleC[k + 2] = s.b;
      rippleC[k + 3] = s.op;
      count += 1;
    }
    activeRippleCount = count;
    rippleGeo.instanceCount = count;
    rippleMesh.visible = count > 0;
    if (count > 0) {
      attrRT.needsUpdate = true;
      attrRS.needsUpdate = true;
      attrRC.needsUpdate = true;
    }
  }

  function decalLifetime(styleId) {
    if (tier === 'low') return styleId === 2 ? 5.5 : (styleId === 1 ? 5.0 : 4.5);
    if (tier === 'med') return styleId === 2 ? 7.0 : (styleId === 1 ? 6.5 : 5.5);
    return styleId === 2 ? 8.0 : (styleId === 1 ? 7.5 : 6.5);
  }

  function spawnScorch(simX, simY, radiusWorld = 1.6, colorHex = 0xff8c32, styleId = 0, dedupKey = null) {
    if (disposed || !fin(simX, simY)) return false;
    if (dedupKey) {
      const prevT = ultDedup.get(dedupKey);
      if (prevT !== undefined && (elapsed - prevT) < 0.50) return false;
      if (ultDedup.size >= 16) ultDedup.clear();
      ultDedup.set(dedupKey, elapsed);
    }

    const wx = simX * S;
    const wz = simY * S;
    const worldDef = source && source.world ? source.world : null;
    const h = typeof terrainHeight === 'function' ? terrainHeight(wx, wz, worldDef) : 0;
    // In river beds / deep cooling channels, render wet-steam + concentric water ripples on WATER_Y instead of charring dry stone
    if (Number.isFinite(h) && h < -0.14) {
      return spawnRiverRipple(wx, wz, radiusWorld, colorHex, styleId);
    }
    const wy = Math.max(0.042, (Number.isFinite(h) ? h : 0) + 0.042);

    const cap = Math.max(1, decalCap);
    const idx = decalCursor % cap;
    decalCursor = (idx + 1) % cap;

    const slot = decalSlots[idx];
    _tmpCol.set(Number.isFinite(colorHex) ? colorHex : 0xff8c32);
    slot.active = true;
    slot.wx = wx;
    slot.wy = wy;
    slot.wz = wz;
    slot.radius = clamp(Number.isFinite(radiusWorld) ? radiusWorld : 1.6, 0.85, 4.5);
    slot.age = 0;
    slot.dur = decalLifetime(styleId);
    slot.rot = randRange(0, Math.PI * 2);
    slot.styleId = styleId;
    slot.seed = randRange(0, 100);
    slot.r = _tmpCol.r;
    slot.g = _tmpCol.g;
    slot.b = _tmpCol.b;
    slot.op = styleId === 2 ? 0.96 : (styleId === 1 ? 0.94 : 0.88);
    return true;
  }

  function stepDecals(dt) {
    decalMat.uniforms.uTime.value = elapsed;
    let count = 0;
    for (let i = 0; i < MAX_DECALS; i += 1) {
      const s = decalSlots[i];
      if (!s.active) continue;
      if (i >= decalCap) {
        s.active = false;
        continue;
      }
      s.age += dt;
      if (s.age >= s.dur) {
        s.active = false;
        continue;
      }
      const k = count * 4;
      decalT[k + 0] = s.wx;
      decalT[k + 1] = s.wy;
      decalT[k + 2] = s.wz;
      decalT[k + 3] = s.radius;

      decalS[k + 0] = clamp(s.age / Math.max(0.1, s.dur), 0, 1);
      decalS[k + 1] = s.rot;
      decalS[k + 2] = s.styleId;
      decalS[k + 3] = s.seed;

      decalG[k + 0] = s.r;
      decalG[k + 1] = s.g;
      decalG[k + 2] = s.b;
      decalG[k + 3] = s.op;
      count += 1;
    }
    activeDecalCount = count;
    decalGeo.instanceCount = count;
    decalMesh.visible = count > 0;
    if (count > 0) {
      attrT.needsUpdate = true;
      attrS.needsUpdate = true;
      attrG.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Fountain Data-Heal Stream (State-Derived, 0 Packets, 0 Draw Calls)
  // ---------------------------------------------------------------------------
  const fountainMap = new Map();
  const fountainFree = [];
  for (let i = 0; i < MAX_FOUNTAIN_ENTRIES; i += 1) {
    fountainFree.push({ acc: 0, crossAcc: 0, phase: 0, toggle: 0 });
  }
  const fountainSeen = new Set();

  function clearFountainTrackers() {
    for (const rec of fountainMap.values()) {
      if (fountainFree.length < MAX_FOUNTAIN_ENTRIES) fountainFree.push(rec);
    }
    fountainMap.clear();
    fountainSeen.clear();
  }

  function stepFountainHeal(dt, st) {
    if (!st || !st.champions || !st.champions.forEach || st.phase !== 'playing' || !parts) {
      if (fountainMap.size > 0) clearFountainTrackers();
      return;
    }
    const worldFountain = (source && source.world && source.world.fountain) || FOUNTAIN;
    const rate = reducedMotion ? 4 : (tier === 'low' ? 4 : (tier === 'med' ? 8 : 14));
    const step = 1 / Math.max(1, rate);
    const allowCross = !reducedMotion && tier !== 'low' && !!sh && SH && SH.PLUS !== undefined;

    fountainSeen.clear();
    st.champions.forEach((ch, key) => {
      if (!ch || ch.dead || !fin(ch.x, ch.y)) return;
      const f = worldFountain && worldFountain[ch.team];
      if (!f || !fin(f.x, f.y)) return;
      if (Math.hypot(ch.x - f.x, ch.y - f.y) > FOUNTAIN_RADIUS) return;

      const needHp = Number.isFinite(ch.maxHp) && ch.maxHp > 0 && Number.isFinite(ch.hp) && ch.hp < ch.maxHp - 2;
      const needMana = Number.isFinite(ch.maxMana) && ch.maxMana > 0 && Number.isFinite(ch.mana) && ch.mana < ch.maxMana - 2;
      if (!needHp && !needMana) return;
      if (!nearCam(ch.x, ch.y)) return;

      const id = ch.id || key;
      fountainSeen.add(id);
      let rec = fountainMap.get(id);
      if (!rec) {
        if (fountainMap.size >= MAX_FOUNTAIN_ENTRIES) return;
        rec = fountainFree.pop() || { acc: 0, crossAcc: 0, phase: 0, toggle: 0 };
        rec.acc = 0;
        rec.crossAcc = 0;
        rec.phase = randRange(0, Math.PI * 2);
        rec.toggle = 0;
        fountainMap.set(id, rec);
      }

      rec.acc += dt;
      rec.crossAcc += dt;
      rec.phase += dt * (reducedMotion ? 0 : 2.6);

      const wx = ch.x * S;
      const wz = ch.y * S;
      let emitted = 0;
      while (rec.acc >= step && emitted < 3) {
        rec.acc -= step;
        emitted += 1;
        const a = rec.phase + randRange(0, Math.PI * 2);
        const rad = randRange(0.42, 0.78);
        let col;
        if (needHp && needMana) {
          rec.toggle ^= 1;
          col = rec.toggle ? (rand() < 0.5 ? 0x39ff9a : 0x7ed957) : (rand() < 0.5 ? 0x38e8ff : 0x0ac8b9);
        } else if (needHp) {
          col = rand() < 0.5 ? 0x39ff9a : 0x7ed957;
        } else {
          col = rand() < 0.5 ? 0x38e8ff : 0x0ac8b9;
        }
        const orbit = reducedMotion ? 0 : 0.36;
        parts.puff(
          wx + Math.cos(a) * rad,
          randRange(0.10, 0.35),
          wz + Math.sin(a) * rad,
          -Math.sin(a) * orbit,
          randRange(1.5, 2.6),
          Math.cos(a) * orbit,
          randRange(0.65, 0.95),
          randRange(0.11, 0.15),
          col,
          0.92,
          0,
          0.35,
        );
      }

      if (allowCross && rec.crossAcc >= 0.42) {
        rec.crossAcc -= 0.42;
        const cCol = needHp && !needMana ? 0x39ff9a : (!needHp && needMana ? 0x38e8ff : 0x6cffd6);
        sh.add({
          type: SH.PLUS,
          x: wx + randRange(-0.22, 0.22),
          y: wz + randRange(-0.22, 0.22),
          z: 0.25,
          sx: 0.48,
          dur: 0.55,
          color: cCol,
          alpha: 0.85,
          prio: 0,
        });
      }
    });

    for (const [id, rec] of fountainMap) {
      if (!fountainSeen.has(id)) {
        fountainMap.delete(id);
        if (fountainFree.length < MAX_FOUNTAIN_ENTRIES) fountainFree.push(rec);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. 3D Last-Hit Gold Coin Parabolic Arc (1 Draw Call, InstancedMesh Cap 24)
  // ---------------------------------------------------------------------------
  const coinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.042, 10);
  coinGeo.rotateZ(Math.PI * 0.5);
  const coinMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, MAX_COINS);
  coinMesh.name = 'fx-gold-coins';
  coinMesh.frustumCulled = false;
  coinMesh.visible = false;
  coinMesh.renderOrder = 14;
  const hdrGold = new THREE.Color(1.42, 1.12, 0.28);
  for (let i = 0; i < MAX_COINS; i += 1) {
    coinMesh.setMatrixAt(i, _zeroMat);
    coinMesh.setColorAt(i, hdrGold);
  }
  coinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  coinMesh.instanceMatrix.needsUpdate = true;
  if (coinMesh.instanceColor) {
    coinMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    coinMesh.instanceColor.needsUpdate = true;
  }
  bfGroup.add(coinMesh);

  const coinSlots = new Array(MAX_COINS);
  let coinSeq = 0;
  for (let i = 0; i < MAX_COINS; i += 1) {
    coinSlots[i] = {
      active: false,
      age: 0,
      dur: 0.46,
      delay: 0,
      sx: 0,
      sy: 0.45,
      sz: 0,
      ex: 0,
      ey: 0.85,
      ez: 0,
      apex: 1.5,
      latX: 0,
      latZ: 0,
      spin: 0,
      targetId: null,
      trailAcc: 0,
      firstInBatch: false,
      seq: 0,
    };
  }
  let activeCoinCount = 0;

  function coinCountFor(n, src) {
    if (n >= 120 || src === 'epic' || src === 'champ' || src === 'plate' || src === 'tower') {
      return tier === 'low' ? 2 : (tier === 'med' ? 3 : 5);
    }
    if (n >= 45 || src === 'monster') {
      return tier === 'low' ? 1 : (tier === 'med' ? 2 : 3);
    }
    return tier === 'low' ? 1 : (tier === 'med' ? 1 : 2);
  }

  function allocCoinSlot() {
    let oldest = null;
    for (let i = 0; i < coinCap; i += 1) {
      const s = coinSlots[i];
      if (!s.active) return s;
      if (!oldest || s.seq < oldest.seq) oldest = s;
    }
    return oldest;
  }

  function onGoldCoin(m) {
    if (disposed || !m || !fin(m.n, m.x, m.y) || !(m.n > 0)) return;
    const targetId = m.id != null ? m.id : (source ? source.localId : null);
    const rec = targetId != null ? lookupEnt(targetId) : null;
    if (!rec || rec.dead || !fin(rec.x, rec.y)) return;

    const distPx = Math.hypot(rec.x - m.x, rec.y - m.y);
    if (distPx < 30 || distPx > 1650) return;

    const count = coinCountFor(m.n, m.src);
    const wx = m.x * S;
    const wz = m.y * S;
    const startGy = sampleGroundY(wx, wz);
    const endWx = rec.x * S;
    const endWz = rec.y * S;
    const endGy = sampleGroundY(endWx, endWz);
    const dx = endWx - wx;
    const dz = endWz - wz;
    const dLen = Math.hypot(dx, dz) || 1;
    // Perpendicular horizontal vector for graceful fanning
    const px = -dz / dLen;
    const pz = dx / dLen;

    for (let i = 0; i < count; i += 1) {
      const slot = allocCoinSlot();
      if (!slot) break;
      coinSeq += 1;
      const spread = count > 1 ? ((i / (count - 1)) - 0.5) * 2.0 : (rand() < 0.5 ? -0.5 : 0.5);
      const latAmp = reducedMotion ? 0.18 : (0.55 + randRange(0, 0.45));
      slot.active = true;
      slot.age = 0;
      slot.delay = i * 0.045;
      slot.dur = 0.44 + i * 0.035;
      slot.sx = wx + randRange(-0.18, 0.18);
      slot.sy = startGy + 0.48 + randRange(0, 0.16);
      slot.sz = wz + randRange(-0.18, 0.18);
      slot.ex = endWx;
      slot.ey = endGy + 0.85;
      slot.ez = endWz;
      slot.apex = (reducedMotion ? 0.95 : 1.45) + randRange(0, 0.55);
      slot.latX = px * spread * latAmp;
      slot.latZ = pz * spread * latAmp;
      slot.spin = randRange(0, Math.PI * 2);
      slot.targetId = targetId;
      slot.trailAcc = 0;
      slot.firstInBatch = i === 0;
      slot.seq = coinSeq;
    }
  }

  function stepCoins(dt) {
    let active = 0;
    let dirty = false;
    const showTrail = !reducedMotion && tier !== 'low' && !!parts;
    const localId = source ? source.localId : null;

    for (let i = 0; i < MAX_COINS; i += 1) {
      const s = coinSlots[i];
      if (!s.active) continue;
      if (i >= coinCap) {
        s.active = false;
        coinMesh.setMatrixAt(i, _zeroMat);
        dirty = true;
        continue;
      }

      s.age += dt;
      if (s.age < s.delay) {
        coinMesh.setMatrixAt(i, _zeroMat);
        active += 1;
        dirty = true;
        continue;
      }

      // Track moving/kiting killer's live chest socket
      const rec = s.targetId != null ? lookupEnt(s.targetId) : null;
      if (rec && !rec.dead) {
        if (units && typeof units.getSocketWorldPos === 'function' && units.getSocketWorldPos(s.targetId, 'chest', _coinEnd)) {
          s.ex = _coinEnd.x;
          s.ey = _coinEnd.y;
          s.ez = _coinEnd.z;
        } else if (fin(rec.x, rec.y)) {
          s.ex = rec.x * S;
          s.ez = rec.y * S;
          s.ey = sampleGroundY(s.ex, s.ez) + 0.85;
        }
      }

      const u = clamp((s.age - s.delay) / Math.max(0.05, s.dur), 0, 1);
      if (u >= 1.0) {
        s.active = false;
        coinMesh.setMatrixAt(i, _zeroMat);
        dirty = true;
        if (sh && SH && SH.FLASH !== undefined) {
          sh.add({ type: SH.FLASH, x: s.ex, y: s.ez, z: s.ey, sx: 0.55, dur: 0.16, color: 0xfff3a8, alpha: 0.9, prio: 0, absY: true });
        }
        if (parts) {
          for (let k = 0; k < 3; k += 1) {
            const a = randRange(0, Math.PI * 2);
            const spd = randRange(1.0, 2.2);
            parts.puff(s.ex, s.ey, s.ez, Math.cos(a) * spd, randRange(0.8, 1.8), Math.sin(a) * spd, 0.24, 0.09, 0xffd23f, 0.95, -2.5, 1.4);
          }
        }
        if (s.firstInBatch) {
          if (units && typeof units.pulseRim === 'function' && s.targetId != null) {
            units.pulseRim(s.targetId, 0xffd23f, 0.85, 0.14);
          }
          if (localId == null || s.targetId === localId) {
            try { AudioManager.coinCollect?.(); } catch (_) { /* ignore */ }
          }
        }
        continue;
      }

      const e = u * u * (3 - 2 * u);
      const sinArc = Math.sin(u * Math.PI);
      const px = s.sx + (s.ex - s.sx) * e + s.latX * sinArc;
      const py = s.sy + (s.ey - s.sy) * e + sinArc * s.apex;
      const pz = s.sz + (s.ez - s.sz) * e + s.latZ * sinArc;

      const scl = u < 0.2
        ? 0.4 + (u / 0.2) * 0.6
        : 1.0 - ((u - 0.2) / 0.8) * 0.45;
      _coinPos.set(px, py, pz);
      if (reducedMotion) {
        _coinEuler.set(0, s.spin + s.age * 3.0, 0);
      } else {
        _coinEuler.set(s.age * 5.0, s.spin + s.age * 12.5, 0);
      }
      _coinQuat.setFromEuler(_coinEuler);
      _coinScl.set(scl, scl, scl);
      _coinMat.compose(_coinPos, _coinQuat, _coinScl);
      coinMesh.setMatrixAt(i, _coinMat);

      if (showTrail) {
        s.trailAcc += dt;
        if (s.trailAcc >= 0.07) {
          s.trailAcc -= 0.07;
          parts.puff(px, py, pz, 0, 0.25, 0, 0.22, 0.085, 0xffd23f, 0.78, 0, 1.2);
        }
      }

      active += 1;
      dirty = true;
    }

    activeCoinCount = active;
    coinMesh.visible = active > 0;
    if (dirty) coinMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------------------
  // Lifecycle, Quality Tiers, Telemetry & Deterministic Disposal
  // ---------------------------------------------------------------------------
  function setQuality(settings) {
    if (!settings || typeof settings !== 'object') return;
    const isLow = !!(settings.lite || settings.lodMode === 'low');
    const isMed = !isLow && settings.lodMode === 'med';
    tier = isLow ? 'low' : (isMed ? 'med' : 'high');
    trailCap = isLow ? 3 : (isMed ? 5 : MAX_WEAPON_TRAILS);
    decalCap = isLow ? 6 : (isMed ? 10 : MAX_DECALS);
    rippleCap = isLow ? 4 : (isMed ? 6 : MAX_RIPPLES);
    coinCap = isLow ? 6 : (isMed ? 12 : MAX_COINS);
    decalMat.uniforms.uLow.value = isLow ? 1.0 : 0.0;
    rippleMat.uniforms.uLow.value = isLow ? 1.0 : 0.0;
    for (let i = trailCap; i < MAX_WEAPON_TRAILS; i += 1) {
      trailSlots[i].active = false;
      trailSlots[i].trail.mesh.visible = false;
    }
  }

  function setReducedMotion(flag) {
    reducedMotion = !!flag;
    decalMat.uniforms.uReducedMotion.value = reducedMotion ? 1.0 : 0.0;
    rippleMat.uniforms.uReducedMotion.value = reducedMotion ? 1.0 : 0.0;
    if (reducedMotion) {
      for (let i = 0; i < MAX_WEAPON_TRAILS; i += 1) {
        trailSlots[i].active = false;
        trailSlots[i].trail.mesh.visible = false;
      }
    }
  }

  function clear() {
    for (let i = 0; i < MAX_WEAPON_TRAILS; i += 1) {
      trailSlots[i].active = false;
      trailSlots[i].trail.mesh.visible = false;
    }
    attackerSwingSign.clear();
    for (let i = 0; i < MAX_DECALS; i += 1) decalSlots[i].active = false;
    activeDecalCount = 0;
    decalGeo.instanceCount = 0;
    decalMesh.visible = false;
    for (let i = 0; i < MAX_RIPPLES; i += 1) rippleSlots[i].active = false;
    activeRippleCount = 0;
    rippleGeo.instanceCount = 0;
    rippleMesh.visible = false;
    ultDedup.clear();
    clearFountainTrackers();
    for (let i = 0; i < MAX_COINS; i += 1) {
      coinSlots[i].active = false;
      coinMesh.setMatrixAt(i, _zeroMat);
    }
    activeCoinCount = 0;
    coinMesh.visible = false;
    coinMesh.instanceMatrix.needsUpdate = true;
  }

  function warmup(gl, cam, sc) {
    if (disposed || !gl || typeof gl.compile !== 'function' || !cam) return;
    const t0 = trailSlots[0];
    const prevTVis = t0.trail.mesh.visible;
    const prevDVis = decalMesh.visible;
    const prevDCnt = decalGeo.instanceCount;
    const prevRVis = rippleMesh.visible;
    const prevRCnt = rippleGeo.instanceCount;
    const prevCVis = coinMesh.visible;

    t0.trail.mesh.visible = true;
    if (prevDCnt === 0) {
      decalT[0] = 0; decalT[1] = -1000; decalT[2] = 0; decalT[3] = 0.01;
      decalS[0] = 0.5; decalS[1] = 0; decalS[2] = 0; decalS[3] = 0;
      decalG[0] = 1; decalG[1] = 0.5; decalG[2] = 0.2; decalG[3] = 0.01;
      attrT.needsUpdate = true; attrS.needsUpdate = true; attrG.needsUpdate = true;
      decalGeo.instanceCount = 1;
    }
    decalMesh.visible = true;
    if (prevRCnt === 0) {
      rippleT[0] = 0; rippleT[1] = -1000; rippleT[2] = 0; rippleT[3] = 0.01;
      rippleS[0] = 0.5; rippleS[1] = 0; rippleS[2] = 0; rippleS[3] = 0;
      rippleC[0] = 0.5; rippleC[1] = 0.9; rippleC[2] = 1; rippleC[3] = 0.01;
      attrRT.needsUpdate = true; attrRS.needsUpdate = true; attrRC.needsUpdate = true;
      rippleGeo.instanceCount = 1;
    }
    rippleMesh.visible = true;
    coinMesh.visible = true;

    try { gl.compile(bfGroup, cam, sc || root); } catch (_) { /* ignore */ }

    t0.trail.mesh.visible = prevTVis;
    decalGeo.instanceCount = prevDCnt;
    decalMesh.visible = prevDVis;
    rippleGeo.instanceCount = prevRCnt;
    rippleMesh.visible = prevRVis;
    coinMesh.visible = prevCVis;
  }

  function update(dt, st, camPos) {
    if (disposed) return;
    elapsed += dt;
    if (st && st.phase && st.phase !== 'playing' && st.phase !== 'ended') {
      if (fountainMap.size > 0) clearFountainTrackers();
    }
    stepWeaponTrails(dt, camPos);
    stepDecals(dt);
    stepRipples(dt);
    stepFountainHeal(dt, st);
    stepCoins(dt);
  }

  function stats() {
    let activeTrails = 0;
    for (let i = 0; i < MAX_WEAPON_TRAILS; i += 1) {
      if (trailSlots[i].active) activeTrails += 1;
    }
    return {
      weaponTrails: activeTrails,
      scorchDecals: activeDecalCount,
      riverRipples: activeRippleCount,
      fountainStreams: fountainMap.size,
      goldCoins: activeCoinCount,
      tier,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clear();
    for (let i = 0; i < MAX_WEAPON_TRAILS; i += 1) {
      trailSlots[i].trail.dispose();
      trailSlots[i].mat.dispose();
    }
    decalGeo.dispose();
    decalMat.dispose();
    rippleGeo.dispose();
    rippleMat.dispose();
    coinGeo.dispose();
    coinMat.dispose();
    coinMesh.dispose();
    if (bfGroup.parent) bfGroup.parent.remove(bfGroup);
  }

  if (quality) setQuality(quality);

  return {
    onMeleeAttack,
    boostMeleeTrailCrit,
    spawnScorch,
    onGoldCoin,
    update,
    warmup,
    setQuality,
    setReducedMotion,
    clear,
    stats,
    dispose,
  };
}
