// Sculpted mechanical turret burst: beveled emerald PCB shards, copper heat-sink fins,
// dual shockwave rings, and tapered overclock/cryo arc blades with zero per-burst allocations.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as T from 'three';

// Module-level scratch colors (zero runtime allocations in add/pose/update).
const _coolWave = new T.Color(0x88eeff);
const _hotWave = new T.Color(0xffd066);
const _coolInner = new T.Color(0x20b2f0);
const _hotInner = new T.Color(0xff7728);
const _coolArc = new T.Color(0x28c8ff);
const _hotArc = new T.Color(0xff9a34);
const _coolCore = new T.Color(0xdcfaff);
const _hotCore = new T.Color(0xfff1b8);
const _finCool = new T.Color(0xffffff);
const _finHot = new T.Color(0xffd59e);

function buildArcBladeGeo() {
  const segs = 10;
  const span = 0.60;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * span;
    const ca = Math.cos(a);
    const sa = -Math.sin(a);
    const rOut = 1.0 - (1.0 - u) * 0.04;
    const thick = 0.03 + 0.21 * Math.sin(u * Math.PI * 0.82);
    const rIn = Math.max(0.72, rOut - thick);
    const base = i * 6;
    pos[base] = ca * rIn;
    pos[base + 1] = 0;
    pos[base + 2] = sa * rIn;
    pos[base + 3] = ca * rOut;
    pos[base + 4] = 0;
    pos[base + 5] = sa * rOut;
    if (i < segs) {
      const a0 = i * 2;
      idx.push(a0, a0 + 1, a0 + 3, a0, a0 + 3, a0 + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildPcbShardGeo() {
  const shape = new T.Shape();
  shape.moveTo(-0.56, -0.34);
  shape.lineTo(0.48, -0.42);
  shape.lineTo(0.62, 0.10);
  shape.lineTo(0.16, 0.48);
  shape.lineTo(-0.42, 0.36);
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.center();
  const p = geo.attributes.position;
  const cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const isTrace = Math.abs(x * 0.72 - y * 0.68) < 0.11 || Math.abs(z) < 0.055;
    if (isTrace) {
      cols[i * 3] = 0.95;
      cols[i * 3 + 1] = 0.78;
      cols[i * 3 + 2] = 0.32;
    } else {
      cols[i * 3] = 0.09;
      cols[i * 3 + 1] = 0.58;
      cols[i * 3 + 2] = 0.34;
    }
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  return geo;
}

function buildHeatsinkFinGeo() {
  const shape = new T.Shape();
  shape.moveTo(-0.50, -0.34);
  shape.lineTo(0.50, -0.34);
  shape.lineTo(0.50, 0.38);
  shape.lineTo(0.30, 0.38);
  shape.lineTo(0.30, -0.06);
  shape.lineTo(0.10, -0.06);
  shape.lineTo(0.10, 0.42);
  shape.lineTo(-0.10, 0.42);
  shape.lineTo(-0.10, -0.06);
  shape.lineTo(-0.30, -0.06);
  shape.lineTo(-0.30, 0.38);
  shape.lineTo(-0.50, 0.38);
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.center();
  const p = geo.attributes.position;
  const cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = T.MathUtils.clamp((y + 0.36) / 0.78, 0, 1);
    cols[i * 3] = 0.62 + t * 0.34;
    cols[i * 3 + 1] = 0.30 + t * 0.31;
    cols[i * 3 + 2] = 0.13 + t * 0.18;
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  return geo;
}

// A short mechanical breakup, centred on the turret rather than the caster.
export function createTurretBurst(scene, { groundY = null } = {}) {
  const root = new T.Group();
  root.name = 'turret-bursts';
  scene.add(root);

  const ring = new T.RingGeometry(0.955, 1, 64).rotateX(-Math.PI / 2);
  const innerRing = new T.RingGeometry(0.86, 0.93, 48).rotateX(-Math.PI / 2);
  const bladeGeo = buildArcBladeGeo();
  const pcbGeo = buildPcbShardGeo();
  const finGeo = buildHeatsinkFinGeo();
  const coreGeometry = new T.IcosahedronGeometry(1, 0);

  const active = [];
  const free = [];
  let debrisLimit = 6;

  const paint = (color, opacity = 1, vertexColors = false) => new T.MeshBasicMaterial({
    color,
    opacity,
    transparent: opacity < 1,
    depthWrite: opacity === 1,
    side: T.DoubleSide,
    toneMapped: false,
    vertexColors,
  });

  function make() {
    const body = new T.Group();
    const wave = new T.Mesh(ring, paint(0xffffff, 0.78));
    const waveInner = new T.Mesh(innerRing, paint(0x20b2f0, 0.65));
    const core = new T.Mesh(coreGeometry, paint(0xffffff));
    const arcs = Array.from({ length: 6 }, () => new T.Mesh(bladeGeo, paint(0x53deff, 0.85)));
    const debris = Array.from({ length: 6 }, (_, i) => {
      const isFin = (i & 1) === 1;
      const mesh = new T.Mesh(isFin ? finGeo : pcbGeo, paint(0xffffff, 1, true));
      mesh.userData.isFin = isFin;
      return mesh;
    });
    wave.position.y = 0.045;
    waveInner.position.y = 0.052;
    body.add(wave, waveInner, core, ...arcs, ...debris);
    return { body, wave, waveInner, core, arcs, debris, age: 0, range: 0, heat: 0 };
  }

  function setQuality(settings) {
    if (!settings || typeof settings !== 'object') return;
    const low = settings.lite === true || settings.lodMode === 'low';
    debrisLimit = low ? 3 : 6;
  }

  function add(message) {
    if (![message.x, message.y, message.r].every(Number.isFinite) || message.r <= 0) return false;
    const item = free.pop() || make();
    item.age = 0;
    item.range = message.r * 0.01;
    item.heat = T.MathUtils.clamp((message.turretHeat || 0) / 100, 0, 1);
    const wx = message.x * 0.01;
    const wz = message.y * 0.01;
    const gy = typeof groundY === 'function' ? groundY(wx, wz) : 0;
    item.body.position.set(wx, Number.isFinite(gy) ? gy : 0, wz);
    item.body.rotation.y = (message.x + message.y) * 0.016;
    item.wave.material.color.copy(_coolWave).lerp(_hotWave, item.heat);
    item.waveInner.material.color.copy(_coolInner).lerp(_hotInner, item.heat);
    item.core.material.color.copy(_coolCore).lerp(_hotCore, item.heat);
    for (let i = 0; i < item.arcs.length; i++) {
      item.arcs[i].material.color.copy(_coolArc).lerp(_hotArc, item.heat);
    }
    for (let i = 0; i < item.debris.length; i++) {
      const mesh = item.debris[i];
      if (mesh.userData.isFin) mesh.material.color.copy(_finCool).lerp(_finHot, item.heat);
      else mesh.material.color.setHex(0xffffff);
    }
    root.add(item.body);
    active.push(item);
    pose(item);
    return true;
  }

  function pose(item) {
    const { age, range, heat, wave, waveInner, core, arcs, debris } = item;
    const spread = 1 - (1 - Math.min(1, age / 0.32)) ** 3;
    const radius = range * (0.10 + 0.90 * spread);
    wave.scale.set(radius, 1, radius);
    wave.material.opacity = Math.max(0, 1 - age / 0.46) * 0.80;

    const innerAge = Math.max(0, age - 0.045);
    const innerSpread = 1 - (1 - Math.min(1, innerAge / 0.34)) ** 3;
    const innerRadius = range * (0.08 + 0.78 * innerSpread);
    waveInner.visible = age >= 0.03 && innerAge < 0.42;
    waveInner.scale.set(innerRadius, 1, innerRadius);
    waveInner.material.opacity = Math.max(0, 1 - innerAge / 0.42) * 0.65;

    // The core punches up, then collapses before the ground wave reaches its edge.
    core.visible = age < 0.16;
    const punch = Math.max(0, 1 - age / 0.16);
    core.position.y = 0.38 + age * 4;
    core.rotation.y = age * 9;
    core.scale.set(0.31 * punch, (0.49 + 0.31 * heat) * punch, 0.31 * punch);

    for (let i = 0; i < arcs.length; i++) {
      const mesh = arcs[i];
      const phase = Math.max(0, age - (i % 2) * 0.035);
      const r = radius * (0.78 + (i % 2) * 0.17);
      mesh.scale.set(r, 1, r);
      mesh.rotation.y = (i * Math.PI) / 3 + phase * (1.5 + heat * 0.8);
      mesh.position.y = 0.075 + (1 - spread) * 0.13;
      mesh.material.opacity = Math.max(0, 1 - phase / 0.40) * 0.88;
    }

    const visCount = debrisLimit;
    const fade = Math.min(1, Math.max(0, (0.80 - age) / 0.24));
    for (let i = 0; i < debris.length; i++) {
      const mesh = debris[i];
      if (i >= visCount) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      const a = (i / visCount) * Math.PI * 2;
      const travel = Math.min(range * 0.86, age * (1.75 + heat * 1.45 + (i % 3) * 0.38));
      const height = Math.max(0.075, 0.48 + age * (2.05 + heat * 1.7 + (i % 2) * 0.68) - 7.6 * age * age);
      mesh.position.set(Math.cos(a) * travel, height, Math.sin(a) * travel);
      mesh.rotation.set(age * (5.2 + i), a + age * 4.4, age * (8.5 + (i % 2) * 2.5));
      const s = (0.18 + (i % 3) * 0.038) * fade;
      if (mesh.userData.isFin) mesh.scale.set(s * 1.05, s * 0.92, s * 1.05);
      else mesh.scale.set(s * 1.15, s * 1.0, s * 1.25);
    }
  }

  function update(dt) {
    for (let i = active.length - 1; i >= 0; i--) {
      const fx = active[i];
      fx.age += dt;
      if (fx.age >= 0.80) {
        root.remove(fx.body);
        free.push(fx);
        active.splice(i, 1);
      } else pose(fx);
    }
  }

  function warmup(gl, cam, sc) {
    if (!gl || typeof gl.compile !== 'function' || !cam) return;
    if (active.length === 0 && free.length === 0) free.push(make());
    const item = free.length > 0 ? free[0] : null;
    if (!item) return;
    item.body.position.set(0, -1000, 0);
    item.wave.visible = true;
    item.waveInner.visible = true;
    item.core.visible = true;
    for (let i = 0; i < item.arcs.length; i++) item.arcs[i].visible = true;
    for (let i = 0; i < item.debris.length; i++) item.debris[i].visible = true;
    root.add(item.body);
    try { gl.compile(root, cam, sc || scene); } catch (_) { /* ignore */ }
    root.remove(item.body);
    item.body.position.set(0, 0, 0);
  }

  return {
    add,
    update,
    setQuality,
    warmup,
    get count() { return active.length; },
    dispose() {
      scene.remove(root);
      for (const fx of [...active, ...free]) fx.body.traverse((o) => o.material?.dispose());
      for (const geo of [ring, innerRing, bladeGeo, pcbGeo, finGeo, coreGeometry]) geo.dispose();
    },
  };
}
