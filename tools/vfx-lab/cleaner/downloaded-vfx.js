import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
export { createAssetFx } from '../../../src/three/fx/texture-bursts.js';

export function createSparringView(group, asset) {
  const root = new T.Group();
  group.add(root);
  const model = clone(asset.scene);
  model.rotation.y = Math.PI;
  root.add(model);
  const bounds = new T.Box3().setFromObject(model);
  const extent = bounds.getSize(new T.Vector3());
  const scale = 1.43 / Math.max(extent.y, .01);
  model.scale.multiplyScalar(scale);
  model.position.y -= bounds.min.y * scale;
  const mats = [];
  model.traverse(object => {
    if (!object.isMesh) return;
    object.material = new T.MeshStandardMaterial({ color: 0x8b3e54, roughness: .67, emissive: 0x000000 });
    mats.push(object.material);
  });
  const mixer = new T.AnimationMixer(model);
  const clips = new Map(asset.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  const idle = 'Idle_FoldArms_Loop';
  const walk = 'Walk_Carry_Loop';
  const hit = 'Hit_Knockback';
  const attack = 'Sword_Regular_A';
  let current;
  let busy = 0;
  let impact = 0;
  let x, z;
  let yaw = -1.15;

  function play(name, once) {
    const action = clips.get(name);
    if (!action || current === action && !once) return;
    current?.fadeOut(.09);
    action.reset().setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
    action.clampWhenFinished = once;
    action.setEffectiveWeight(1).fadeIn(.09).play();
    current = action;
    busy = once ? action.getClip().duration : 0;
  }

  play(idle, false);
  return {
    hit() { impact = .11; play(hit, true); },
    attack() { play(attack, true); },
    update(actor, dt) {
      root.visible = Boolean(actor && !actor.dead);
      if (!root.visible) return;
      const nx = actor.x / 100;
      const nz = actor.y / 100;
      const movement = x === undefined ? 0 : Math.hypot(nx - x, nz - z);
      if (movement > .004 && movement < .4) {
        const angle = Math.atan2(nx - x, nz - z);
        yaw += Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw)) * Math.min(1, dt * 16);
      }
      x = nx;
      z = nz;
      root.position.set(nx, 0, nz);
      root.rotation.y = yaw;
      busy -= dt;
      impact -= dt;
      if (busy <= 0) play(movement > .007 ? walk : idle, false);
      mixer.update(dt);
      for (const mat of mats) mat.emissive.setHex(impact > 0 ? 0xe7afc4 : 0x000000);
    },
    dispose() {
      mixer.stopAllAction();
      group.remove(root);
      mats.forEach(material => material.dispose());
    }
  };
}
