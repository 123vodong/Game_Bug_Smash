// world/index.js - static arena for any source.world (5v5 Open Office or a Story floor). Contract (Renderer.js):
//   createWorld({scene,source,renderer,quality,mode}) -> {sun, root, update(ctx), setDoor(id,state), setQuality(settings), dispose()}
// Reads only source.world (static) and, for sun-follow, the local champion from ctx.state.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { IS_MOBILE } from '../core/Quality.js';
import { makeGround, makePads, disposeTree, S } from './ground.js';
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
  const W = (world.w || 6000) * S;
  const H = (world.h || 6000) * S;
  const lite = !!(quality && (quality.lite || quality.ibl === false || quality.lodMode === 'low'));
  const isDesktopHigh = !lite && !IS_MOBILE && (!quality || quality.lodMode === 'high');
  const aniso = lite ? 1 : Math.min(8, (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy()) || 1);

  const root = new THREE.Group();
  root.name = 'world';
  scene.add(root);

  const ground = makeGround(world, aniso, lite, isDesktopHigh);
  const outskirts = makeOutskirts(world, lite);
  const pads = makePads(world, lite);
  const walls = makeWalls(world, aniso, lite);
  const bushes = makeBushes(world, lite);
  root.add(ground, outskirts, pads, walls.group);
  if (bushes) root.add(bushes);

  const codeWalls = makeCodeWalls(world, lite);
  if (codeWalls) root.add(codeWalls);
  const props = makeProps(world, lite);
  if (props) root.add(props);

  const camps = makeCamps(world);
  const epics = makeEpics(world);
  const relics = (!source || !source.world || source.world.id === '5v5') ? makeRelics() : null;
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
  const codeUni = codeWalls && codeWalls.userData ? codeWalls.userData.uni : null;
  const bushUni = bushes && bushes.userData ? bushes.userData.uni : null;
  const bushFx = bushes && bushes.userData ? bushes.userData.fx : null;

  let curLite = lite;
  const setQuality = (s) => {
    if (!s) return;
    const isLite = !!(s.lite || s.ibl === false || s.lodMode === 'low');
    curLite = isLite;
    const hasShadow = s.shadow !== 'off' && s.shadow !== 0;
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

      if (curLite) {
        if ((frameIdx & 1) === 1) {
          if (gWaterUni && gWaterUni.uTime) gWaterUni.uTime.value = t;
          if (codeUni && codeUni.uTime) codeUni.uTime.value = t;
          if (bushUni && bushUni.uTime) bushUni.uTime.value = t;
          if (camps) camps.update(c, localId);
          if (epics) epics.update(c);
          if (relics) relics.update(c);
        }
        if (walls && walls.update) walls.update(dt, t);
        if (bushFx) bushFx.update(c, dt);
        const me = c.state && c.state.champions && c.state.champions.get && c.state.champions.get(localId);
        if (me) lights.follow(me.x * S, me.y * S);
        return;
      }

      if (gUniforms && gUniforms.uTime) gUniforms.uTime.value = t;
      if (gWaterUni && gWaterUni.uTime) gWaterUni.uTime.value = t;
      if (codeUni && codeUni.uTime) codeUni.uTime.value = t;
      if (bushUni && bushUni.uTime) bushUni.uTime.value = t;
      if (walls && walls.update) walls.update(dt, t);
      if (bushFx) bushFx.update(c, dt);
      if (camps) camps.update(c, localId);
      if (epics) epics.update(c);
      if (relics) relics.update(c);
      const me = c.state && c.state.champions && c.state.champions.get && c.state.champions.get(localId);
      if (me) lights.follow(me.x * S, me.y * S);
      if (lights && lights.update) lights.update(dt, t);
    },
    setDoor(id, state) {
      if (walls && walls.setDoor) walls.setDoor(id, state);
    },
    setQuality,
    dispose() {
      if (lights && lights.dispose) lights.dispose();
      disposeTree(root);
    },
  };
}
export default createWorld;
