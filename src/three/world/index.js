// world/index.js - static arena for any source.world (5v5 Open Office or a Story floor). Contract (Renderer.js):
//   createWorld({scene,source,renderer,quality,mode}) -> {sun, root, update(ctx), setDoor(id,state), setQuality(settings), dispose()}
// Reads only source.world (static) and, for sun-follow, the local champion from ctx.state.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { CRUNCH_MS } from '../../../shared/moba/rules.js';
import { EPIC_SPOTS } from '../../../shared/moba/map.js';
import { IS_MOBILE } from '../core/Quality.js';
import { makeGround, makePads, disposeTree, S } from './ground.js';
import { createVisionGrid } from './vision.js';
import { makeWalls } from './walls.js';
import { makeBushes } from './bushes.js';
import { makeCodeWalls } from './codewalls.js';
import { makeProps } from './props.js';
import { makeLights } from './lights.js';
import { makeCamps } from './camps.js';
import { makeRelics } from './relics.js';
import { makeEpics } from './epics.js';
import { makeOutskirts } from './outskirts.js';

const EMPTY_CTX = Object.freeze({});

function applySubQuality(sub, settings, isLite) {
  if (!sub) return;
  if (typeof sub.setQuality === 'function') sub.setQuality(settings);
  const fn = typeof sub.setLite === 'function'
    ? sub.setLite
    : (sub.userData && typeof sub.userData.setLite === 'function'
        ? sub.userData.setLite
        : (sub.group && sub.group.userData && typeof sub.group.userData.setLite === 'function'
            ? sub.group.userData.setLite
            : null));
  if (fn) fn(isLite);
}

export function createWorld({ scene, source, renderer, quality, mode } = {}) {
  const world = (source && source.world) || { id: '5v5', w: 6000, h: 6000, walls: [], bushes: [], fountain: {} };
  const is5v5World = !world.id || world.id === '5v5';
  const W = (world.w || 6000) * S;
  const H = (world.h || 6000) * S;
  const lite = !!(quality && (quality.lite || quality.ibl === false || quality.lodMode === 'low'));
  const isDesktopHigh = !lite && !IS_MOBILE && (!quality || quality.lodMode === 'high');
  const aniso = lite ? 1 : Math.min(8, (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy()) || 1);

  const root = new THREE.Group();
  root.name = 'world';
  scene.add(root);

  const vision = createVisionGrid({ THREE, world, source, quality });
  const vUni = vision.uniforms;
  const ground = makeGround(world, aniso, lite, isDesktopHigh, vUni);
  const outskirts = makeOutskirts(world, lite);
  const pads = makePads(world, lite, vUni);
  const walls = makeWalls(world, aniso, lite, vUni);
  const bushes = makeBushes(world, lite, vUni, vision);
  root.add(ground, outskirts, pads, walls.group);
  if (bushes) root.add(bushes);

  const codeWalls = makeCodeWalls(world, lite, vUni);
  if (codeWalls) root.add(codeWalls);
  const props = makeProps(world, lite, vUni);
  if (props) root.add(props);

  const camps = makeCamps(world, vUni, vision);
  const epics = makeEpics(world, vUni, vision);
  const relics = (!source || !source.world || source.world.id === '5v5') ? makeRelics(vUni, world) : null;
  if (camps && camps.group) root.add(camps.group);
  if (epics && epics.group) root.add(epics.group);
  if (relics && relics.group) root.add(relics.group);

  const lights = makeLights(scene, { quality });
  if (lights && typeof lights.setBiome === 'function') lights.setBiome(world);
  lights.follow(W / 2, H / 2);

  const gUniforms = ground && ground.userData ? ground.userData.uniforms : null;
  const gWaterUni = ground && ground.userData && ground.userData.water && ground.userData.water.material
    ? ground.userData.water.material.uniforms
    : null;
  const waterFx = ground && ground.userData ? ground.userData.waterFx : null;
  const codeUni = codeWalls && codeWalls.userData ? codeWalls.userData.uni : null;
  const bushUni = bushes && bushes.userData ? bushes.userData.uni : null;
  const bushFx = bushes && bushes.userData ? bushes.userData.fx : null;

  let mediaReducedMotion = false;
  let worldReducedMotion = null;
  let rmMql = null;
  const onRmChange = (e) => { mediaReducedMotion = !!(e && e.matches); };
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      rmMql = window.matchMedia('(prefers-reduced-motion: reduce)');
      mediaReducedMotion = !!rmMql.matches;
      if (typeof rmMql.addEventListener === 'function') rmMql.addEventListener('change', onRmChange);
    }
  } catch (_) { /* ignore */ }

  const resolveReducedMotion = (c) => {
    if (typeof c.reducedMotion === 'boolean') return c.reducedMotion;
    if (worldReducedMotion !== null) return worldReducedMotion;
    const ic = typeof window !== 'undefined' && window.__three && window.__three.fxDebug && window.__three.fxDebug.impactController;
    if (ic && typeof ic.isReducedMotion === 'function') return !!ic.isReducedMotion();
    return mediaReducedMotion;
  };

  const PIT_MOOD_DIST_SQ = 1350 * 1350;
  const deriveAtmosphereMode = (st, srvNow, focusSimX, focusSimY) => {
    if (!st || !is5v5World || st.phase !== 'playing') return 'normal';
    if (st.startedAt > 0 && srvNow > 0 && (srvNow - st.startedAt) >= CRUNCH_MS) return 'crunch';
    if (epics && typeof epics.getEngagement === 'function' && Number.isFinite(focusSimX) && Number.isFinite(focusSimY)) {
      const eng = epics.getEngagement();
      if (eng.upper >= 0.35) {
        const ddx = focusSimX - EPIC_SPOTS.deadline.x;
        const ddy = focusSimY - EPIC_SPOTS.deadline.y;
        if (ddx * ddx + ddy * ddy <= PIT_MOOD_DIST_SQ) {
          return eng.upperKind === 'herald' ? 'pit_herald' : 'pit_deadline';
        }
      }
      if (eng.golden >= 0.35) {
        const dgx = focusSimX - EPIC_SPOTS.golden.x;
        const dgy = focusSimY - EPIC_SPOTS.golden.y;
        if (dgx * dgx + dgy * dgy <= PIT_MOOD_DIST_SQ) {
          return 'pit_golden';
        }
      }
    }
    if (st.buffBlue === 'deadline' && srvNow < (st.buffBlueUntil || 0)) return 'deadline_blue';
    if (st.buffRed === 'deadline' && srvNow < (st.buffRedUntil || 0)) return 'deadline_red';
    return 'normal';
  };

  let curLite = lite;
  const setQuality = (s) => {
    if (!s) return;
    const isLite = !!(s.lite || s.ibl === false || s.lodMode === 'low');
    curLite = isLite;
    const hasShadow = s.shadow !== 'off' && s.shadow !== 0;
    if (vision && vision.setQuality) vision.setQuality(s);
    applySubQuality(lights, s, isLite);
    applySubQuality(ground, s, isLite);
    if (gUniforms && gUniforms.uLow) gUniforms.uLow.value = isLite ? 1 : 0;
    if (ground) ground.receiveShadow = hasShadow && !isLite;
    applySubQuality(pads, s, isLite);
    applySubQuality(outskirts, s, isLite);
    applySubQuality(walls, s, isLite);
    applySubQuality(codeWalls, s, isLite);
    applySubQuality(bushes, s, isLite);
    applySubQuality(props, s, isLite);
    applySubQuality(camps, s, isLite);
    applySubQuality(epics, s, isLite);
    applySubQuality(relics, s, isLite);
  };
  if (quality) setQuality(quality);

  // Pre-allocated camera look-at ground focus scratch (zero per-frame allocations)
  const _lookAt = { x: W * 0.5, z: H * 0.5, valid: false };
  const resolveLookAt = (c, me, pred, out) => {
    const camTarget = c.camera && c.camera.userData && c.camera.userData.cam && c.camera.userData.cam.target;
    if (camTarget && Number.isFinite(camTarget.x) && Number.isFinite(camTarget.z)) {
      out.x = camTarget.x;
      out.z = camTarget.z;
      out.valid = true;
      return out;
    }
    const rawCam = c.camera;
    const threeCam = rawCam && rawCam.isCamera
      ? rawCam
      : (rawCam && rawCam.camera && rawCam.camera.isCamera ? rawCam.camera : null);
    if (threeCam && threeCam.position && threeCam.matrixWorld) {
      const e = threeCam.matrixWorld.elements;
      const pos = threeCam.position;
      if (pos.y > 0.1 && e[9] > 0.15) {
        const dist = pos.y / e[9];
        const fx = pos.x - e[8] * dist;
        const fz = pos.z - e[10] * dist;
        if (Number.isFinite(fx) && Number.isFinite(fz)) {
          out.x = fx;
          out.z = fz;
          out.valid = true;
          return out;
        }
      }
    }
    if (pred && me && !me.dead && Number.isFinite(pred.x) && Number.isFinite(pred.y)) {
      out.x = pred.x * S;
      out.z = pred.y * S;
      out.valid = true;
      return out;
    }
    if (me && Number.isFinite(me.x) && Number.isFinite(me.y)) {
      out.x = me.x * S;
      out.z = me.y * S;
      out.valid = true;
      return out;
    }
    out.valid = false;
    return out;
  };

  let lastT = 0;
  let frameIdx = 0;
  return {
    sun: lights.sun,
    root,
    update(ctx) {
      const c = ctx || EMPTY_CTX;
      const t = c.t || 0;
      const dt = c.dtSec != null ? c.dtSec : Math.max(0, t - lastT);
      lastT = t;
      frameIdx = (frameIdx + 1) | 0;
      const localId = source ? source.localId : null;
      const rawPred = c.pred || (c.camera && c.camera.userData && c.camera.userData.pred) || null;
      const pred = (!source || source.kind === 'online' || c.pred) ? rawPred : null;
      const reducedMotion = resolveReducedMotion(c);
      const me = c.state && c.state.champions && c.state.champions.get && c.state.champions.get(localId);
      resolveLookAt(c, me, pred, _lookAt);
      const focusSimX = _lookAt.valid ? (_lookAt.x / S) : NaN;
      const focusSimY = _lookAt.valid ? (_lookAt.z / S) : NaN;

      vision.update(c, dt, pred);

      if (curLite) {
        if ((frameIdx & 1) === 1) {
          if (gWaterUni && gWaterUni.uTime) gWaterUni.uTime.value = t;
          if (codeUni && codeUni.uTime) codeUni.uTime.value = t;
          if (bushUni && bushUni.uTime) bushUni.uTime.value = t;
          if (camps) camps.update(c, localId);
          if (epics) epics.update(c, dt * 2, reducedMotion, localId);
          if (relics) relics.update(c);
        }
        if (walls && walls.update) walls.update(dt, t);
        if (bushFx) bushFx.update(c, dt, localId);
        if (_lookAt.valid) lights.follow(_lookAt.x, _lookAt.z);
        const atmoMode = deriveAtmosphereMode(c.state, c.srvNow || 0, focusSimX, focusSimY);
        if (lights && lights.setAtmosphere) lights.setAtmosphere(atmoMode, dt, t, reducedMotion);
        return;
      }

      if (gUniforms && gUniforms.uTime) gUniforms.uTime.value = t;
      if (gWaterUni && gWaterUni.uTime) gWaterUni.uTime.value = t;
      if (waterFx) waterFx.update(c, dt, localId, pred);
      if (codeUni && codeUni.uTime) codeUni.uTime.value = t;
      if (bushUni && bushUni.uTime) bushUni.uTime.value = t;
      if (walls && walls.update) walls.update(dt, t);
      if (bushFx) bushFx.update(c, dt, localId);
      if (camps) camps.update(c, localId);
      if (epics) epics.update(c, dt, reducedMotion, localId);
      if (relics) relics.update(c);
      if (_lookAt.valid) lights.follow(_lookAt.x, _lookAt.z);
      const atmoMode = deriveAtmosphereMode(c.state, c.srvNow || 0, focusSimX, focusSimY);
      if (lights && lights.setAtmosphere) lights.setAtmosphere(atmoMode, dt, t, reducedMotion);
      if (lights && lights.update) lights.update(dt, t);
    },
    setDoor(id, state) {
      if (walls && walls.setDoor) walls.setDoor(id, state);
    },
    getVisionCanvas: () => (vision.isEnabled() ? vision.minimapCanvas : null),
    setFogOfWar: (v) => vision.setOverride(v),
    setReducedMotion: (v) => { worldReducedMotion = typeof v === 'boolean' ? v : null; },
    setQuality,
    dispose() {
      if (rmMql && typeof rmMql.removeEventListener === 'function') {
        try { rmMql.removeEventListener('change', onRmChange); } catch (_) { /* ignore */ }
      }
      rmMql = null;
      if (vision && vision.dispose) vision.dispose();
      if (waterFx && waterFx.dispose) waterFx.dispose();
      if (lights && lights.dispose) lights.dispose();
      disposeTree(root);
    },
  };
}
export default createWorld;
