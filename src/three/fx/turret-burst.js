import * as T from 'three';

// A short mechanical breakup, centred on the turret rather than the caster.
export function createTurretBurst(scene) {
  const root = new T.Group();
  root.name = 'turret-bursts';
  scene.add(root);
  const ring = new T.RingGeometry(.963, 1, 64).rotateX(-Math.PI / 2);
  const sector = new T.RingGeometry(.84, 1, 10, 1, 0, .58).rotateX(-Math.PI / 2);
  const housing = new T.BoxGeometry(1, 1, 1);
  const coreGeometry = new T.IcosahedronGeometry(1, 0);
  const active = [];
  const free = [];
  const paint = (color, opacity = 1) => new T.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, depthWrite: opacity === 1,
    side: T.DoubleSide, toneMapped: false
  });

  function make() {
    const body = new T.Group();
    const wave = new T.Mesh(ring, paint(0xffffff, .7));
    const core = new T.Mesh(coreGeometry, paint(0xffffff));
    const arcs = Array.from({ length: 6 }, () => new T.Mesh(sector, paint(0x53deff, .8)));
    const debris = Array.from({ length: 6 }, () => new T.Mesh(housing, paint(0x2f4654)));
    wave.position.y = .045;
    body.add(wave, core, ...arcs, ...debris);
    return { body, wave, core, arcs, debris, age: 0, range: 0, heat: 0 };
  }

  function add(message) {
    if (![message.x, message.y, message.r].every(Number.isFinite) || message.r <= 0) return false;
    const item = free.pop() || make();
    item.age = 0;
    item.range = message.r * .01;
    item.heat = T.MathUtils.clamp((message.turretHeat || 0) / 100, 0, 1);
    item.body.position.set(message.x * .01, 0, message.y * .01);
    item.body.rotation.y = (message.x + message.y) * .016;
    item.wave.material.color.setHex(0x8cecff);
    for (const arc of item.arcs) arc.material.color.setHex(0x28b9ed).lerp(new T.Color(0xffa849), item.heat);
    root.add(item.body);
    active.push(item);
    pose(item);
    return true;
  }

  function pose(item) {
    const { age, range, heat, wave, core, arcs, debris } = item;
    const spread = 1 - (1 - Math.min(1, age / .32)) ** 3;
    const radius = range * (.10 + .90 * spread);
    wave.scale.set(radius, 1, radius);
    wave.material.opacity = Math.max(0, 1 - age / .46) * .75;
    // The core punches up, then collapses before the ground wave reaches its edge.
    core.visible = age < .16;
    const punch = Math.max(0, 1 - age / .16);
    core.position.y = .38 + age * 4;
    core.scale.set(.31 * punch, (.49 + .31 * heat) * punch, .31 * punch);
    arcs.forEach((mesh, i) => {
      const phase = Math.max(0, age - i % 2 * .035);
      const r = radius * (.79 + (i % 2) * .16);
      mesh.scale.set(r, 1, r);
      mesh.rotation.y = i * Math.PI / 3 + phase * 1.4;
      mesh.position.y = .07 + (1 - spread) * .12;
      mesh.material.opacity = Math.max(0, 1 - phase / .39) * .85;
    });
    debris.forEach((mesh, i) => {
      const a = i * Math.PI / 3;
      const travel = Math.min(range * .83, age * (1.7 + heat * 1.4 + (i % 3) * .37));
      const height = Math.max(.075, .46 + age * (1.9 + heat * 1.7 + (i % 2) * .65) - 7.5 * age * age);
      mesh.position.set(Math.cos(a) * travel, height, Math.sin(a) * travel);
      mesh.rotation.set(age * (5 + i), a + age * 4, age * 9);
      const s = (.14 + i % 3 * .032) * Math.min(1, (0.8 - age) / .24);
      mesh.scale.set(s, s * .66, s * 1.45);
    });
  }

  function update(dt) {
    for (let i = active.length - 1; i >= 0; i--) {
      const fx = active[i];
      fx.age += dt;
      if (fx.age >= .80) {
        root.remove(fx.body);
        free.push(fx);
        active.splice(i, 1);
      } else pose(fx);
    }
  }

  return { add, update, get count() { return active.length; }, dispose() {
    scene.remove(root);
    for (const fx of [...active, ...free]) fx.body.traverse(o => o.material?.dispose());
    for (const geo of [ring, sector, housing, coreGeometry]) geo.dispose();
  } };
}
