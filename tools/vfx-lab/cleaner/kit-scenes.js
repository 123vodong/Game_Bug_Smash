import * as T from 'three';
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const clamp = T.MathUtils.clamp;
const lerp = T.MathUtils.lerp;
const skillData = CHAMPIONS.embedded.skills;
const turretSpec = skillData.q.obj;
const sites = [[-1.4, -1.65], [.35, 1.48], [2.0, -1.15]];

export function createKitScenes(parent) {
  const root = new T.Group();
  parent.add(root);
  const metal = new T.MeshStandardMaterial({ color: 0x33405b });
  const cyan = new T.MeshBasicMaterial({ color: 0x78f3ff });
  const magenta = new T.MeshBasicMaterial({ color: 0xbb7aff, transparent: true, opacity: .55 });
  const cube = new T.BoxGeometry(1, 1, 1);
  const ring = new T.RingGeometry(.88, 1, 48).rotateX(-Math.PI / 2);
  const vent = new T.RingGeometry(skillData.e.objcmd.inner / 100, skillData.e.objcmd.radius / 100, 48).rotateX(-Math.PI / 2);
  function mesh(group, geometry, material, x, y, z, sx, sy, sz) {
    const object = new T.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.scale.set(sx, sy, sz);
    group.add(object);
    return object;
  }

  const turrets = sites.map(([x, z]) => {
    const base = new T.Group();
    base.position.set(x, 0, z);
    root.add(base);
    mesh(base, cube, metal, 0, .13, 0, .65, .26, .65);
    const gun = new T.Group();
    gun.position.y = .48;
    base.add(gun);
    mesh(gun, cube, metal, 0, 0, 0, .32, .40, .35);
    const barrel = mesh(gun, cube, cyan, 0, .04, .31, .16, .12, .48);
    const heat = mesh(base, cube, new T.MeshBasicMaterial(), 0, .84, 0, .52, .07, .09);
    const muzzle = mesh(gun, cube, cyan, 0, .04, .67, .22, .22, .25);
    const mist = mesh(root, vent, magenta, x, .035, z, 1, 1, 1);
    const blast = mesh(root, ring, cyan, x, .05, z, 1, 1, 1);
    const bolt = mesh(root, cube, cyan, x, .53, z, .10, .10, .24);
    return { base, gun, barrel, heat, muzzle, mist, blast, bolt };
  });
  const trail = Array.from({ length: 30 }, () => mesh(root, ring, magenta, 0, .05, 0, .13, 1, .13));
  const originRing = mesh(root, ring, magenta, 0, .06, 0, .68, 1, .68);
  const destRing = mesh(root, ring, cyan, 0, .065, 0, .69, 1, .69);
  const shadow = new T.Group();
  root.add(shadow);
  let path = [];
  let shadowModel;
  let shadowOwner;
  const ink = new T.MeshBasicMaterial({ color: 0x8658b6, transparent: true, opacity: .78 });

  function begin() {
    const heading = Math.random() * Math.PI * 2;
    path = Array.from({ length: 7 }, (_, i) => {
      const angle = heading + i * .87 + (Math.random() - .5) * .35;
      return new T.Vector2(-.7 + Math.cos(angle) * 2.25, Math.sin(angle) * 1.75);
    });
  }
  function point(t) {
    const step = clamp(t / .55, 0, path.length - 1);
    const a = Math.min(path.length - 2, Math.floor(step));
    return path[a].clone().lerp(path[a + 1], step - a);
  }
  function shadowOf(view) {
    if (shadowOwner === view) return;
    if (shadowModel) shadow.remove(shadowModel);
    shadowOwner = view;
    shadowModel = clone(view.model);
    shadowModel.position.set(0, 0, 0);
    shadowModel.rotation.set(0, 0, 0);
    shadowModel.traverse(object => { if (object.isMesh) object.material = ink; });
    shadow.add(shadowModel);
  }
  function reset() {
    for (const object of root.children) object.visible = false;
  }

  function update({ champion, move, age: t, state, view, dummy, emit, cast, visuals }) {
    reset();
    if (champion === 'pixel' && move === 'e') {
      const castAt = 3.25;
      const now = point(t < castAt ? t : castAt - 3);
      const start = point(castAt);
      const end = point(castAt - 3);
      state.x = now.x * 100;
      state.y = now.y * 100;
      cast(t >= castAt, () => emit({ k: 'blink', x0: start.x * 100, y0: start.y * 100, x1: state.x, y1: state.y }));
      if (visuals) {
        for (const [i, dot] of trail.entries()) {
          const stamp = i * .11;
          const at = point(stamp);
          dot.visible = stamp <= Math.min(t, castAt);
          dot.position.set(at.x, .045, at.y);
        }
        destRing.visible = true;
        destRing.position.set(end.x, .065, end.y);
        originRing.visible = t >= castAt;
        originRing.position.set(start.x, .06, start.y);
      }
      return t < castAt ? 'Đi bộ · ghi lịch sử 3 giây' : 'Quay về vị trí cách đây 3 giây';
    }

    if (champion === 'zero') {
      const castAt = move === 'q' ? .42 : 1.35;
      const anchor = point(.4);
      const sx = .95 + anchor.x * .35, sz = -1.05 + anchor.y * .28;
      const casterX = lerp(-2.65, -.8, clamp(t / 1.1, 0, 1));
      const swapped = move === 'w' && t >= castAt;
      const behind = move === 'r' && t >= castAt;
      state.x = (swapped ? sx : behind ? clamp(dummy.position.x + .52, .25, 3.45) : casterX) * 100;
      state.y = (swapped ? sz : behind ? dummy.position.z : .55) * 100;
      shadowOf(view);
      shadow.visible = t >= (move === 'r' ? castAt : .42) && t < (move === 'q' ? 6.42 : 4.1);
      shadow.position.set(swapped ? casterX : move === 'r' && t >= castAt ? casterX : sx, 0, swapped || move === 'r' && t >= castAt ? .55 : sz);
      shadow.rotation.y = view.yaw;
      cast(t >= castAt, () => {
        if (move === 'w') {
          emit({ k: 'blink', x0: casterX * 100, y0: 55, x1: sx * 100, y1: sz * 100 });
          emit({ k: 'blink', x0: sx * 100, y0: sz * 100, x1: casterX * 100, y1: 55 });
        } else if (move === 'e') {
          for (const [x, y] of [[state.x, state.y], [sx * 100, sz * 100]]) emit({ k: 'circle', x, y, r: CHAMPIONS.zero.skills.e.radius });
        } else if (move === 'r') {
          emit({ k: 'blink', x0: casterX * 100, y0: 55, x1: state.x, y1: state.y });
        } else emit({ k: 'blink', x0: sx * 100, y0: sz * 100 });
      });
      view.root.visible = !(swapped && t < castAt + .9);
      if (move === 'e' && t >= castAt && t < castAt + .16) dummy.rotation.z = -.18;
      if (move === 'r' && t >= castAt && t < castAt + 1) dummy.rotation.z = -.1;
      return !shadow.visible ? 'Đi bộ · chuẩn bị chiêu' : swapped ? 'Zero và bóng đã đổi vị trí' : 'Bóng đang ở trên sân';
    }

    const castAt = 2.05;
    const active = t >= castAt;
    state.x = lerp(-3, -1.8, clamp(t / 1.2, 0, 1)) * 100;
    state.y = 85 * Math.sin(clamp(t / 1.6, 0, 1) * Math.PI / 2);
    cast(active, () => {});
    let hit = false;
    for (const [i, tr] of turrets.entries()) {
      const deployedAt = .35 + i * .49;
      const elapsed = Math.max(0, t - deployedAt);
      const normal = turretSpec.atkMs / 1000;
      const overclock = move === 'w' && active;
      const sinceCast = Math.max(0, t - castAt);
      const cadence = normal * (overclock ? skillData.w.objcmd.atkMul : 1);
      const clock = overclock ? sinceCast : elapsed;
      const phase = clock % cadence;
      const startHeat = 9 + i * 13;
      const heatBeforeCast = startHeat + Math.floor((castAt - deployedAt) / normal) * turretSpec.heat.perShot;
      const overheatAt = Math.ceil((turretSpec.heat.max - heatBeforeCast) /
        (turretSpec.heat.perShot * skillData.w.objcmd.heatMul)) * cadence;
      const exploded = move === 'r' && active || overclock && sinceCast >= overheatAt;
      const blastTime = move === 'r' ? sinceCast : sinceCast - overheatAt;
      const heat = move === 'e' && active
        ? Math.floor(sinceCast / normal) * turretSpec.heat.perShot
        : startHeat + (overclock
          ? heatBeforeCast - startHeat + Math.floor(sinceCast / cadence) * turretSpec.heat.perShot * skillData.w.objcmd.heatMul
          : Math.floor(elapsed / normal) * turretSpec.heat.perShot);
      tr.base.visible = t >= deployedAt && !exploded;
      tr.base.scale.setScalar(.65 + .35 * clamp(elapsed / .16, 0, 1));
      const dx = dummy.position.x - tr.base.position.x, dz = dummy.position.z - tr.base.position.z;
      tr.gun.rotation.y = Math.atan2(dx, dz);
      tr.barrel.position.z = .31 - (phase < .09 ? .13 * (1 - phase / .09) : 0);
      tr.heat.scale.x = .52 * clamp(heat / 100, .03, 1);
      tr.heat.material.color.setHSL(.55 * (1 - clamp(heat / 100, 0, 1)), 1, .57);
      tr.muzzle.visible = visuals && phase < .075;
      const inRange = Math.hypot(dx, dz) * 100 <= turretSpec.range;
      tr.muzzle.visible &&= inRange;
      tr.bolt.visible = visuals && tr.base.visible && inRange && phase < .22;
      tr.bolt.rotation.y = tr.gun.rotation.y;
      tr.bolt.position.set(lerp(tr.base.position.x, dummy.position.x, phase / .22), .47, lerp(tr.base.position.z, dummy.position.z, phase / .22));
      tr.mist.visible = visuals && move === 'e' && active && sinceCast < 1.5;
      tr.blast.visible = visuals && exploded && blastTime < .55;
      if (exploded) tr.blast.scale.setScalar(lerp(.4, turretSpec.heat.explode.radius / 100, clamp(blastTime / .35, 0, 1)));
      hit ||= tr.base.visible && inRange && phase > .19 && phase < .25 || exploded && blastTime < .15 && Math.hypot(dx, dz) * 100 <= turretSpec.heat.explode.radius;
    }
    if (hit) dummy.rotation.z = -.12;
    if (!active || move === 'q') return 'Đã đặt ' + sites.filter((_, i) => t >= .35 + i * .49).length + '/3 trụ';
    return ({ w: '3 trụ · tăng nhịp bắn', e: '3 trụ · xả nhiệt về 0', r: '3 trụ · nổ đồng thời' })[move];
  }
  return { begin, reset, update };
}
