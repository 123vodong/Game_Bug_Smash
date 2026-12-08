// story/pickups.js - Floor pickups as programmer-office props: coffee mug, gold coin stack,
// blue keycard, sticky note, with pooled luminous magnet tether glow rings (200 px range)
// and pooled sparkle bursts on collection.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createPickups({ scene, source }) -> { update(tSec, dtSec), count(), dispose() }
import * as THREE from 'three';
import { paint, merge, bx } from '../units/geo.js';
import { S } from '../world/ground.js';

const GLOW = {
  coffee: 0xc8864a,
  gold: 0xffd23f,
  keycard: 0x39c2ff,
  keycard_red: 0xff3b5c,
  keycard_gold: 0xffd23f,
  keycard_purple: 0xc084fc,
  keycard_cyan: 0x00f5d4,
  note: 0xfff27a,
};
const SPARKLE_TINT = {
  coffee: 0xf2b572,
  gold: 0xffe066,
  keycard: 0x5ee0ff,
  keycard_red: 0xff6e89,
  keycard_gold: 0xffe680,
  keycard_purple: 0xe879f9,
  keycard_cyan: 0x7efce8,
  note: 0xfff69e,
};
const MAGNET_RANGE_PX = 200;
const MAX_TETHER_SLOTS = 24;
const MAX_SPARKLES = 48;
const MAX_BURST_RINGS = 8;

function visualKey(kind, keyName) {
  if (kind !== 'keycard') return kind;
  if (keyName === 'red') return 'keycard_red';
  if (keyName === 'gold') return 'keycard_gold';
  if (keyName === 'purple') return 'keycard_purple';
  if (keyName === 'cyan') return 'keycard_cyan';
  return 'keycard';
}

function resolveVfxRoot(scene) {
  if (!scene) return scene;
  const root = scene.parent || scene;
  if (root && typeof root.getObjectByName === 'function') {
    const vfx = root.getObjectByName('vfx-root');
    if (vfx) return vfx;
  }
  return scene;
}

function kindGeos() {
  const cyl = (rt, rb, h, x, y, z, c, g = 0) => paint(new THREE.CylinderGeometry(rt, rb, h, 10).translate(x, y, z), c, 0, g);
  const mkKeycard = (bodyCol, ledCol, stripeCol) => merge([
    bx(0.62, 0.04, 0.4, 0, 0.1, 0, bodyCol, 0.5),
    bx(0.14, 0.045, 0.1, -0.18, 0.11, -0.08, 0xffd23f, 0.8),
    bx(0.5, 0.045, 0.04, 0, 0.11, 0.12, stripeCol),
    bx(0.5, 0.045, 0.02, 0, 0.11, 0.17, 0xffffff, 0.4),
    bx(0.12, 0.05, 0.06, 0.2, 0.11, -0.1, ledCol, 1.5),
  ]);
  return {
    coffee: merge([
      cyl(0.2, 0.16, 0.34, 0, 0.17, 0, 0xf4f4f0),
      cyl(0.17, 0.17, 0.03, 0, 0.34, 0, 0x6b4a2b),
      paint(new THREE.TorusGeometry(0.09, 0.025, 6, 10).translate(0.24, 0.18, 0), 0xf4f4f0),
      bx(0.05, 0.14, 0.02, -0.05, 0.46, 0, 0xffffff, 0, 0.5),
      bx(0.05, 0.14, 0.02, 0.06, 0.5, 0, 0xffffff, 0, 0.5),
    ]),
    gold: merge([
      cyl(0.2, 0.2, 0.06, 0, 0.03, 0, 0xffd23f, 0.4),
      cyl(0.2, 0.2, 0.06, 0.02, 0.09, 0.01, 0xffc21a, 0.4),
      cyl(0.2, 0.2, 0.06, -0.01, 0.15, -0.01, 0xffd23f, 0.4),
      bx(0.12, 0.02, 0.02, 0, 0.19, 0, 0xb8860b),
    ]),
    keycard: mkKeycard(0x2a7fd8, 0x39c2ff, 0x0b1e3a),
    keycard_red: mkKeycard(0xd82848, 0xff5270, 0x3a0b16),
    keycard_gold: mkKeycard(0xd89f1c, 0xffe066, 0x382608),
    keycard_purple: mkKeycard(0x7c3aed, 0xe879f9, 0x260c42),
    keycard_cyan: mkKeycard(0x0b7a75, 0x00f5d4, 0x04282c),
    note: merge([
      bx(0.42, 0.03, 0.42, 0, 0.05, 0, 0xfff27a, 0.35),
      bx(0.3, 0.032, 0.02, 0, 0.055, -0.08, 0x8a7a1a),
      bx(0.26, 0.032, 0.02, 0, 0.055, -0.02, 0x8a7a1a),
      bx(0.2, 0.032, 0.02, 0, 0.055, 0.04, 0x8a7a1a),
    ]),
  };
}

export function createPickups({ scene, source } = {}) {
  const root = new THREE.Group();
  root.name = 'story-pickups';
  scene.add(root);

  const vfxParent = resolveVfxRoot(scene);
  const vfxRoot = new THREE.Group();
  vfxRoot.name = 'story-pickups-vfx';
  if (vfxParent) vfxParent.add(vfxRoot);

  const geos = kindGeos();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2, emissive: 0x333333, emissiveIntensity: 1 });
  const disc = new THREE.CircleGeometry(0.55, 24).rotateX(-Math.PI / 2);
  const discMats = {};
  for (const k in GLOW) {
    discMats[k] = new THREE.MeshBasicMaterial({ color: GLOW[k], transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false });
  }

  // ---- Pooled luminous magnet tether rings + tether energy beams (zero per-frame alloc) ----
  const tetherRingGeo = new THREE.RingGeometry(0.46, 0.62, 32).rotateX(-Math.PI / 2);
  const tetherBeamGeo = new THREE.PlaneGeometry(0.15, 1.0).rotateX(-Math.PI / 2);
  const tetherPool = [];
  for (let i = 0; i < MAX_TETHER_SLOTS; i++) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd23f, transparent: true, opacity: 0.22,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd23f, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const ring = new THREE.Mesh(tetherRingGeo, ringMat);
    ring.visible = false; ring.frustumCulled = false; ring.renderOrder = 4;
    const beam = new THREE.Mesh(tetherBeamGeo, beamMat);
    beam.visible = false; beam.frustumCulled = false; beam.renderOrder = 4;
    vfxRoot.add(ring, beam);
    tetherPool.push({ inUse: false, ring, ringMat, beam, beamMat });
  }

  function acquireTether(kind) {
    for (let i = 0; i < MAX_TETHER_SLOTS; i++) {
      if (!tetherPool[i].inUse) {
        const s = tetherPool[i];
        s.inUse = true;
        const c = GLOW[kind] || GLOW.note;
        s.ringMat.color.set(c);
        s.beamMat.color.set(SPARKLE_TINT[kind] || c);
        s.ring.visible = true;
        s.beam.visible = false;
        return s;
      }
    }
    return null;
  }

  function releaseTether(s) {
    if (!s || !s.inUse) return;
    s.inUse = false;
    s.ring.visible = false;
    s.beam.visible = false;
  }

  // ---- Pooled collection sparkle burst (InstancedMesh + expanding flash rings) ----
  const sparkleGeo = new THREE.OctahedronGeometry(0.075, 0);
  const sparkleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.96,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const sparkleInst = new THREE.InstancedMesh(sparkleGeo, sparkleMat, MAX_SPARKLES);
  sparkleInst.frustumCulled = false;
  sparkleInst.renderOrder = 6;
  sparkleInst.count = 0;
  sparkleInst.visible = false;
  sparkleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const _col = new THREE.Color(0xffffff);
  const _col2 = new THREE.Color(0xffffff);
  sparkleInst.setColorAt(0, _col);
  sparkleInst.instanceColor.setUsage(THREE.DynamicDrawUsage);
  vfxRoot.add(sparkleInst);

  const spActive = new Uint8Array(MAX_SPARKLES);
  const spX = new Float32Array(MAX_SPARKLES);
  const spY = new Float32Array(MAX_SPARKLES);
  const spZ = new Float32Array(MAX_SPARKLES);
  const spVx = new Float32Array(MAX_SPARKLES);
  const spVy = new Float32Array(MAX_SPARKLES);
  const spVz = new Float32Array(MAX_SPARKLES);
  const spAge = new Float32Array(MAX_SPARKLES);
  const spLife = new Float32Array(MAX_SPARKLES);
  const spScl = new Float32Array(MAX_SPARKLES);
  const spR = new Float32Array(MAX_SPARKLES);
  const spG = new Float32Array(MAX_SPARKLES);
  const spB = new Float32Array(MAX_SPARKLES);
  let spCursor = 0;

  const burstRingGeo = new THREE.RingGeometry(0.68, 1.0, 32).rotateX(-Math.PI / 2);
  const burstRings = [];
  for (let i = 0; i < MAX_BURST_RINGS; i++) {
    const bMat = new THREE.MeshBasicMaterial({
      color: 0xffd23f, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const mesh = new THREE.Mesh(burstRingGeo, bMat);
    mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 5;
    vfxRoot.add(mesh);
    burstRings.push({ active: false, age: 0, dur: 0.42, mesh, mat: bMat });
  }
  let brCursor = 0;

  const _m4 = new THREE.Matrix4();
  const _p3 = new THREE.Vector3();
  const _s3 = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _eul = new THREE.Euler();

  const views = new Map(); // id -> { g, mesh, glow, tether, k, taken, t, ph, spin, sx, sy }
  const burstedIds = new Set();
  const dead = [];
  let disposed = false;

  function triggerSparkleBurst(simX, simY, kind, id = '') {
    if (disposed || !Number.isFinite(simX) || !Number.isFinite(simY)) return;
    if (id) {
      if (burstedIds.has(id)) return;
      burstedIds.add(id);
    }
    const wx = simX * S;
    const wz = simY * S;
    const baseCol = SPARKLE_TINT[kind] || GLOW[kind] || 0xffd23f;
    _col.set(baseCol);
    _col2.set(0xffffff);

    // 14 rising twisting diamond sparkles
    for (let i = 0; i < 14; i++) {
      const idx = spCursor;
      spCursor = (spCursor + 1) % MAX_SPARKLES;
      const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 0.75 + Math.random() * 1.9;
      spActive[idx] = 1;
      spX[idx] = wx + Math.cos(ang) * 0.14;
      spY[idx] = 0.25 + Math.random() * 0.25;
      spZ[idx] = wz + Math.sin(ang) * 0.14;
      spVx[idx] = Math.cos(ang) * spd;
      spVy[idx] = 2.0 + Math.random() * 2.6;
      spVz[idx] = Math.sin(ang) * spd;
      spAge[idx] = 0;
      spLife[idx] = 0.38 + Math.random() * 0.28;
      spScl[idx] = 0.75 + Math.random() * 0.85;
      const mix = i % 3 === 0 ? 0.65 : 0.2;
      spR[idx] = _col.r * (1 - mix) + _col2.r * mix;
      spG[idx] = _col.g * (1 - mix) + _col2.g * mix;
      spB[idx] = _col.b * (1 - mix) + _col2.b * mix;
    }

    // Expanding luminous collection ring
    let br = null;
    for (let i = 0; i < MAX_BURST_RINGS; i++) {
      if (!burstRings[i].active) { br = burstRings[i]; break; }
    }
    if (!br) { br = burstRings[brCursor]; brCursor = (brCursor + 1) % MAX_BURST_RINGS; }
    br.active = true;
    br.age = 0;
    br.dur = 0.42;
    br.mat.color.set(baseCol);
    br.mat.opacity = 0.9;
    br.mesh.position.set(wx, 0.08, wz);
    br.mesh.scale.setScalar(0.25);
    br.mesh.visible = true;
  }

  const offStory = source && typeof source.on === 'function' ? source.on('story', (m) => {
    if (disposed || !m || m.k !== 'pickup') return;
    let px = m.x, py = m.y;
    let keyName = m.key || '';
    if (!Number.isFinite(px) || !Number.isFinite(py) || (m.kind === 'keycard' && !keyName)) {
      const v = m.id ? views.get(m.id) : null;
      if (v) { if (!Number.isFinite(px)) px = v.sx; if (!Number.isFinite(py)) py = v.sy; if (!keyName && v.keyName) keyName = v.keyName; }
      else {
        const arr = source.sim && source.sim.story && source.sim.story.pickups;
        if (arr) {
          for (let i = 0; i < arr.length; i++) {
            if (arr[i].id === m.id) {
              if (!Number.isFinite(px)) px = arr[i].x;
              if (!Number.isFinite(py)) py = arr[i].y;
              if (!keyName && arr[i].key) keyName = arr[i].key;
              break;
            }
          }
        }
      }
    }
    if (Number.isFinite(px) && Number.isFinite(py)) {
      triggerSparkleBurst(px, py, visualKey(m.kind, keyName), m.id || '');
    }
  }) : null;

  function make(p) {
    const vk = visualKey(p.kind, p.key);
    const g = new THREE.Group();
    g.position.set(p.x * S, 0, p.y * S);
    const mesh = new THREE.Mesh(geos[vk] || geos[p.kind] || geos.note, mat);
    mesh.scale.setScalar(p.kind === 'keycard' ? 1.6 : 1.3);
    mesh.castShadow = false;
    g.add(mesh);
    const glow = new THREE.Mesh(disc, discMats[vk] || discMats[p.kind] || discMats.note);
    glow.position.y = 0.04;
    g.add(glow);
    root.add(g);
    const tether = acquireTether(vk);
    if (tether) tether.ring.position.set(p.x * S, 0.055, p.y * S);
    const ph = Math.random() * 6.28;
    const v = { g, mesh, glow, tether, k: p.kind, vk, keyName: p.key || '', taken: false, t: 0, ph, spin: ph, sx: p.x, sy: p.y };
    views.set(p.id, v);
    return v;
  }

  function update(t, dt) {
    if (disposed) return;
    const dts = Math.min(0.1, Math.max(0, dt || 0));
    const s = source && source.sim && source.sim.story;
    const st = source && source.state ? source.state() : null;
    const me = st && st.champions && st.champions.get ? st.champions.get(source.localId) : null;
    const meAlive = !!(me && !me.dead && Number.isFinite(me.x) && Number.isFinite(me.y));

    if (s && s.pickups) {
      const arr = s.pickups;
      for (let i = 0; i < arr.length; i++) {
        const p = arr[i];
        let v = views.get(p.id);
        if (!p.taken && !v) {
          v = make(p);
        } else if (v) {
          v.sx = p.x;
          v.sy = p.y;
          if (p.taken && !v.taken) {
            v.taken = true;
            triggerSparkleBurst(p.x, p.y, v.vk || p.kind, p.id);
          }
        }
      }
    }

    for (const [id, v] of views) {
      if (v.taken) {
        v.t += dts;
        const k = Math.min(1, v.t / 0.38);
        v.mesh.position.y = 0.5 + k * 1.4;
        v.mesh.rotation.y += dts * 10;
        v.mesh.scale.setScalar(Math.max(0.01, (v.k === 'keycard' ? 1.6 : 1.3) * (1 + k * 0.5)) * (1 - k));
        v.glow.scale.setScalar(1 + k * 1.3);
        if (v.tether) {
          v.tether.beam.visible = false;
          v.tether.ring.scale.setScalar(1.2 + k * 1.4);
          v.tether.ringMat.opacity = Math.max(0, 0.75 * (1 - k));
        }
        if (k >= 1) dead.push(id);
      } else {
        // Track live magnetized pickup position smoothly
        const tx = v.sx * S;
        const tz = v.sy * S;
        v.g.position.x += (tx - v.g.position.x) * Math.min(1, dts * 22);
        v.g.position.z += (tz - v.g.position.z) * Math.min(1, dts * 22);

        let prox = 0;
        let dSim = 9999;
        if (meAlive) {
          dSim = Math.hypot(me.x - v.sx, me.y - v.sy);
          if (dSim < MAGNET_RANGE_PX) {
            const raw = 1 - dSim / MAGNET_RANGE_PX;
            prox = raw * raw * (3 - 2 * raw);
          }
        }

        v.spin += dts * (1.6 + prox * 6.5);
        v.mesh.position.y = 0.35 + prox * 0.34 + 0.12 * Math.sin(t * (2.4 + prox * 3.0) + v.ph);
        v.mesh.rotation.y = v.spin;
        v.glow.scale.setScalar(0.9 + prox * 0.45 + 0.15 * Math.sin(t * 3 + v.ph));

        if (v.tether) {
          const rx = v.g.position.x;
          const rz = v.g.position.z;
          v.tether.ring.position.set(rx, 0.055, rz);
          v.tether.ring.rotation.y = t * (1.1 + prox * 4.2) + v.ph;
          const rScale = 0.92 + prox * 0.78 + 0.09 * Math.sin(t * (3.2 + prox * 6.0) + v.ph);
          v.tether.ring.scale.setScalar(rScale);
          v.tether.ringMat.opacity = 0.20 + prox * 0.68 + 0.06 * Math.sin(t * 5 + v.ph);

          if (prox > 0.01 && meAlive) {
            const mx = me.x * S;
            const mz = me.y * S;
            const dx = mx - rx;
            const dz = mz - rz;
            const distW = Math.hypot(dx, dz);
            if (distW > 0.08) {
              v.tether.beam.visible = true;
              v.tether.beam.position.set((rx + mx) * 0.5, 0.24, (rz + mz) * 0.5);
              v.tether.beam.rotation.y = Math.atan2(dx, dz);
              v.tether.beam.scale.set(0.75 + prox * 0.75, 1, distW);
              v.tether.beamMat.opacity = (0.18 + prox * 0.52) * (0.8 + 0.2 * Math.sin(t * 14 + v.ph));
            } else {
              v.tether.beam.visible = false;
            }
          } else {
            v.tether.beam.visible = false;
          }
        }
      }
    }

    while (dead.length) {
      const id = dead.pop();
      const v = views.get(id);
      if (v) {
        releaseTether(v.tether);
        root.remove(v.g);
        views.delete(id);
      }
    }

    // Update collection sparkles
    let liveSp = 0;
    for (let i = 0; i < MAX_SPARKLES; i++) {
      if (!spActive[i]) continue;
      spAge[i] += dts;
      if (spAge[i] >= spLife[i]) { spActive[i] = 0; continue; }
      spVy[i] -= 2.4 * dts;
      spX[i] += spVx[i] * dts;
      spY[i] = Math.max(0.05, spY[i] + spVy[i] * dts);
      spZ[i] += spVz[i] * dts;
      const u = spAge[i] / spLife[i];
      const twinkle = 0.65 + 0.35 * Math.sin(t * 24 + i * 2.1);
      const sc = spScl[i] * (1 - u * u) * twinkle;
      _p3.set(spX[i], spY[i], spZ[i]);
      _eul.set(spAge[i] * 7 + i, spAge[i] * 9 + i, 0);
      _q.setFromEuler(_eul);
      _s3.set(sc * 0.75, sc * 1.4, sc * 0.75);
      _m4.compose(_p3, _q, _s3);
      sparkleInst.setMatrixAt(liveSp, _m4);
      const fade = 1 - 0.3 * u;
      _col.setRGB(spR[i] * fade, spG[i] * fade, spB[i] * fade);
      sparkleInst.setColorAt(liveSp, _col);
      liveSp++;
    }
    sparkleInst.count = liveSp;
    sparkleInst.visible = liveSp > 0;
    if (liveSp > 0) {
      sparkleInst.instanceMatrix.needsUpdate = true;
      if (sparkleInst.instanceColor) sparkleInst.instanceColor.needsUpdate = true;
    }

    // Update collection burst rings
    for (let i = 0; i < MAX_BURST_RINGS; i++) {
      const br = burstRings[i];
      if (!br.active) continue;
      br.age += dts;
      if (br.age >= br.dur) { br.active = false; br.mesh.visible = false; continue; }
      const u = br.age / br.dur;
      const ease = 1 - (1 - u) * (1 - u);
      br.mesh.scale.setScalar(0.25 + 1.35 * ease);
      br.mat.opacity = 0.9 * (1 - u);
    }
  }

  return {
    update,
    count: () => views.size,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (offStory) { try { offStory(); } catch (_) { /* ignore */ } }
      scene.remove(root);
      if (vfxParent) vfxParent.remove(vfxRoot);
      for (const k in geos) geos[k].dispose();
      mat.dispose();
      disc.dispose();
      for (const k in discMats) discMats[k].dispose();
      tetherRingGeo.dispose();
      tetherBeamGeo.dispose();
      for (let i = 0; i < MAX_TETHER_SLOTS; i++) {
        tetherPool[i].ringMat.dispose();
        tetherPool[i].beamMat.dispose();
      }
      sparkleGeo.dispose();
      sparkleMat.dispose();
      sparkleInst.dispose();
      burstRingGeo.dispose();
      for (let i = 0; i < MAX_BURST_RINGS; i++) burstRings[i].mat.dispose();
      views.clear();
      burstedIds.clear();
    },
  };
}
export default createPickups;
