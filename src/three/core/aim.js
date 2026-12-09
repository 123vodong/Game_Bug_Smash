// Aim previews for the 3D renderer (port of TeamModeScene._drawAim / _drawDragPreview).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Everything is drawn flat on the ground at TRUE sim size: scene x = sim x * 0.01, scene z = sim y * 0.01.
// createAim({THREE, scene}) -> aim
//   aim.begin()                              start a frame (all pooled meshes are released)
//   aim.drawSkill(sk, pos, target, o)        preview of skill spec `sk` cast from pos {x,y} toward target {x,y}
//                                            o: {alpha, nav, kit, targetPos, charge}
//   aim.drawDrag(sk, pos, A, m, alpha)       two-point preview (Pixel Q): A fixed, B follows the cursor up to obj.len
//   aim.drawSelf(pos, r, color, alpha)       self ring
//   aim.drawAaRange(pos, r, col, a, cursor)  Auto-Attack range ring + cursor in-range reticle
//   aim.drawReticle(x, y, inRange, col, a)   pooled cursor target reticle (in-range cyan / out-of-range muted)
//   aim.end()                                hide what this frame did not use
//   aim.dispose()
// Pools are fixed (no per-frame allocation): 10 rings, 6 discs, 14 rects (+outline), 2 sectors, 1 reticle.
import * as R from '../../../shared/moba/rules.js';
import { CHAMP_RADIUS } from '../../../shared/moba/map.js';

const S = 0.01;          // sim px -> world units (mirrors Renderer.js S)
const Y = 0.07;          // just above the floor
const SEG = 40;          // sector arc segments
const TARGET_CAST_SLACK = R.TARGET_CAST_SLACK ?? 30; // mirrors server TARGET_CAST_SLACK

export function createAim({ THREE, scene }) {
  const root = new THREE.Group(); root.name = 'aimPreview'; root.renderOrder = 40; scene.add(root);
  const mat = (line) => {
    const p = { transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide };
    return line ? new THREE.LineBasicMaterial(p) : new THREE.MeshBasicMaterial(p);
  };
  const ringGeo = new THREE.RingGeometry(0.955, 1, 64).rotateX(-Math.PI / 2);
  const discGeo = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2);
  const rectGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  const outGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.5), new THREE.Vector3(1, 0, -0.5), new THREE.Vector3(1, 0, 0.5), new THREE.Vector3(0, 0, 0.5)]);
  const reticleCrossGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.42, 0, 0), new THREE.Vector3(-0.18, 0, 0),
    new THREE.Vector3(0.18, 0, 0), new THREE.Vector3(0.42, 0, 0),
    new THREE.Vector3(0, 0, -0.42), new THREE.Vector3(0, 0, -0.18),
    new THREE.Vector3(0, 0, 0.18), new THREE.Vector3(0, 0, 0.42),
  ]);
  const reticleDiaGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, -0.24), new THREE.Vector3(0.24, 0, 0),
    new THREE.Vector3(0, 0, 0.24), new THREE.Vector3(-0.24, 0, 0),
  ]);
  const mk = (geo, n, line) => { const a = []; for (let i = 0; i < n; i++) { const m = new (line ? THREE.LineLoop : THREE.Mesh)(geo, mat(line)); m.visible = false; m.renderOrder = 40; root.add(m); a.push(m); } return a; };
  const rings = mk(ringGeo, 10), discs = mk(discGeo, 6);
  const rects = [];
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group(); g.visible = false;
    const f = new THREE.Mesh(rectGeo, mat(false)); f.renderOrder = 40;
    const o = new THREE.LineLoop(outGeo, mat(true)); o.renderOrder = 41;
    g.add(f, o); g.userData = { f, o }; root.add(g); rects.push(g);
  }
  const sectors = [];
  for (let i = 0; i < 2; i++) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 2 * 3), 3));
    const idx = [];
    for (let k = 0; k < SEG; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, mat(false)); m.visible = false; m.frustumCulled = false; m.renderOrder = 40; root.add(m); sectors.push(m);
  }
  // Pooled cursor target reticle (zero per-frame alloc)
  const reticle = new THREE.Group();
  reticle.visible = false;
  const reticleCross = new THREE.LineSegments(reticleCrossGeo, mat(true));
  reticleCross.renderOrder = 42;
  const reticleDia = new THREE.LineLoop(reticleDiaGeo, mat(true));
  reticleDia.renderOrder = 42;
  reticle.add(reticleCross, reticleDia);
  root.add(reticle);

  const used = { ring: 0, disc: 0, rect: 0, sec: 0, ret: 0 }, prev = { ring: 0, disc: 0, rect: 0, sec: 0, ret: 0 };

  function style(m, col, a, fill) { m.material.color.setHex(col); m.material.opacity = Math.max(0, Math.min(1, a)); if (fill !== undefined) m.visible = true; }
  function ring(x, y, r, col, a) {
    if (used.ring >= rings.length || !(r > 0)) return; const m = rings[used.ring++];
    m.position.set(x * S, Y, y * S); m.scale.set(r * S, 1, r * S); style(m, col, a, 1);
  }
  function disc(x, y, r, col, a) {
    if (used.disc >= discs.length || !(r > 0)) return; const m = discs[used.disc++];
    m.position.set(x * S, Y - 0.01, y * S); m.scale.set(r * S, 1, r * S); style(m, col, a, 1);
  }
  /** band from A to B with the given width (sim px) */
  function rect(ax, ay, bx, by, w, col, fa, la) {
    if (used.rect >= rects.length) return; const g = rects[used.rect++];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-3;
    g.position.set(ax * S, Y - 0.005, ay * S); g.rotation.y = -Math.atan2(dy, dx); g.scale.set(len * S, 1, w * S);
    style(g.userData.f, col, fa); style(g.userData.o, col, la); g.visible = true;
  }
  function sector(x, y, r0, r1, a0, a1, col, a) {
    if (used.sec >= sectors.length) return; const m = sectors[used.sec++];
    const p = m.geometry.attributes.position.array;
    for (let k = 0; k <= SEG; k++) {
      const an = a0 + (a1 - a0) * (k / SEG), c = Math.cos(an), s = Math.sin(an), o = k * 6;
      p[o] = c * r0 * S; p[o + 1] = 0; p[o + 2] = s * r0 * S; p[o + 3] = c * r1 * S; p[o + 4] = 0; p[o + 5] = s * r1 * S;
    }
    m.geometry.attributes.position.needsUpdate = true;
    m.position.set(x * S, Y - 0.005, y * S); style(m, col, a, 1);
  }

  function drawReticleAt(x, y, inRange = true, col = 0x0ac8b9, a = 1) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    used.ret = 1;
    reticle.position.set(x * S, Y + 0.012, y * S);
    const c = inRange ? col : 0x7b93a8;
    const op = (inRange ? 0.92 : 0.48) * Math.max(0, Math.min(1, a));
    reticleCross.material.color.setHex(c);
    reticleCross.material.opacity = op;
    reticleDia.material.color.setHex(inRange ? 0xe8ffff : 0x7b93a8);
    reticleDia.material.opacity = op * 0.85;
    reticle.scale.setScalar(inRange ? 1.0 : 0.88);
    reticle.visible = true;
  }

  const aim = {
    begin() { used.ring = used.disc = used.rect = used.sec = used.ret = 0; },
    end() {
      for (let i = used.ring; i < prev.ring; i++) rings[i].visible = false;
      for (let i = used.disc; i < prev.disc; i++) discs[i].visible = false;
      for (let i = used.rect; i < prev.rect; i++) rects[i].visible = false;
      for (let i = used.sec; i < prev.sec; i++) sectors[i].visible = false;
      if (used.ret === 0 && prev.ret > 0) reticle.visible = false;
      prev.ring = used.ring; prev.disc = used.disc; prev.rect = used.rect; prev.sec = used.sec; prev.ret = used.ret;
    },
    drawSelf(pos, r, col, a) { disc(pos.x, pos.y, r, col, 0.12 * a); ring(pos.x, pos.y, r, col, 0.8 * a); },
    drawReticle(x, y, inRange = true, col = 0x0ac8b9, a = 1) { drawReticleAt(x, y, inRange, col, a); },
    drawAaRange(pos, r, col = 0x0ac8b9, a = 0.9, cursor = null) {
      if (!pos || !(r > 0)) return;
      disc(pos.x, pos.y, r, col, 0.08 * a);
      ring(pos.x, pos.y, r, col, 0.85 * a);
      ring(pos.x, pos.y, Math.max(12, r - 18), 0xe8ffff, 0.22 * a);
      if (cursor && Number.isFinite(cursor.x) && Number.isFinite(cursor.y)) {
        const inR = Math.hypot(cursor.x - pos.x, cursor.y - pos.y) <= r + CHAMP_RADIUS + (R.RANGE_SLACK ?? 12);
        drawReticleAt(cursor.x, cursor.y, inR, col, a);
      }
    },
    /** Pixel-Q style: A fixed, B follows the cursor up to obj.len (2D _drawDragPreview). */
    drawDrag(sk, pos, A, m, a = 1) {
      const col = sk.color ?? 0x39c2ff, maxLen = (sk.obj && sk.obj.len) || 400, th = (sk.obj && sk.obj.thick) || 36;
      const dx = m.x - A.x, dy = m.y - A.y, d = Math.hypot(dx, dy), ux = d > 8 ? dx / d : 1, uy = d > 8 ? dy / d : 0, reach = Math.min(d, maxLen);
      if (sk.range && pos) ring(pos.x, pos.y, sk.range, col, 0.4 * a);
      rect(A.x, A.y, A.x + ux * maxLen, A.y + uy * maxLen, Math.max(6, th * 0.15), col, 0.1 * a, 0.35 * a); // ghost: full reach
      rect(A.x, A.y, A.x + ux * reach, A.y + uy * reach, th, col, 0.3 * a, 0.95 * a);                      // the band that will be placed
      disc(A.x, A.y, th * 0.55, col, 0.9 * a); ring(A.x, A.y, th * 0.55 + 6, 0xffffff, 0.9 * a);
      disc(A.x + ux * reach, A.y + uy * reach, th * 0.55, col, 0.9 * a); ring(A.x + ux * reach, A.y + uy * reach, th * 0.55 + 6, 0xffffff, 0.9 * a);
      return reach;
    },
    /** Spec-driven preview (2D _drawAim branches). target = aim point (sim px). */
    drawSkill(sk, pos, target, o = {}) {
      const a = o.alpha == null ? 1 : o.alpha, col = sk.color ?? 0xffffff, nav = o.nav;
      const sc = (base, key) => {
        if (base == null || typeof o.charge !== 'number' || !sk.hold || !sk.hold.scale) return base;
        const p = sk.hold.scale[key];
        return p ? base * (p[0] + (p[1] - p[0]) * Math.max(0, Math.min(1, o.charge))) : base;
      };
      const baseRange = sk.range != null
        ? sk.range
        : (sk.charge && sk.charge.range) || (sk.grapple && sk.grapple.range) || 0;
      const range = sc(baseRange, 'range'), width = sc(sk.width, 'width'), radius = sc(sk.radius, 'radius');
      if (sk.type === 'rewind' && sk.rewind && sk.rewind.radius) { aim.drawSelf(pos, sk.rewind.radius, col, a); return; }
      if (range && !sk.global) ring(pos.x, pos.y, range, col, 0.55 * a);
      const selfArea = sk.type === 'self' || sk.type === 'allies' || ((sk.type === 'circle' || sk.type === 'zone') && !range);
      if (selfArea && radius) { aim.drawSelf(pos, radius, col, a); if (sk.inner) ring(pos.x, pos.y, sk.inner, col, 0.6 * a); return; }
      if (!target) return;
      const dx = target.x - pos.x, dy = target.y - pos.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      if (range > 0 && !sk.global) {
        const ref = (sk.type === 'target' && o.targetPos) ? o.targetPos : target;
        const refD = ref === target ? d : Math.hypot(ref.x - pos.x, ref.y - pos.y);
        drawReticleAt(target.x, target.y, refD <= range + TARGET_CAST_SLACK, 0x0ac8b9, a);
      }
      if (o.targetPos) { ring(o.targetPos.x, o.targetPos.y, 46, 0xffd23f, 0.9 * a); }
      if (sk.global) {
        rect(pos.x, pos.y, pos.x + ux * range, pos.y + uy * range, width || 120, col, 0.12 * a, 0.7 * a); ring(target.x, target.y, 40, col, 0.35 * a);
        drawReticleAt(target.x, target.y, true, col, a);
      } else if (sk.type === 'cone' || sk.type === 'arc') {
        const base = Math.atan2(uy, ux), half = ((sk.angle || 90) * Math.PI) / 360;
        sector(pos.x, pos.y, sk.type === 'arc' ? sk.inner || 0 : 0, range, base - half, base + half, col, 0.2 * a);
      } else if (sk.type === 'line') {
        rect(pos.x, pos.y, pos.x + ux * range, pos.y + uy * range, width || 100, col, 0.2 * a, 0.65 * a);
      } else if (sk.type === 'grapple') {
        const gr = sk.grapple || {};
        const hitR = gr.hitRadius || 76;
        if (gr.mode === 'champ') {
          const tp = o.targetPos;
          if (tp) {
            const inR = Math.hypot(tp.x - pos.x, tp.y - pos.y) <= range + TARGET_CAST_SLACK;
            const tc = inR ? col : 0xff4a4a;
            rect(pos.x, pos.y, tp.x, tp.y, 26, tc, 0.18 * a, 0.8 * a);
            disc(tp.x, tp.y, hitR, tc, 0.16 * a);
            ring(tp.x, tp.y, hitR, tc, 0.9 * a);
          } else {
            const r = Math.min(d, range);
            rect(pos.x, pos.y, pos.x + ux * r, pos.y + uy * r, 24, col, 0.16 * a, 0.72 * a);
            ring(pos.x + ux * r, pos.y + uy * r, hitR, col, 0.8 * a);
          }
        } else {
          const tx = pos.x + ux * range, ty = pos.y + uy * range;
          let hit = { x: tx, y: ty, hit: false };
          if (nav && nav.clipMove) { try { hit = nav.clipMove(pos.x, pos.y, tx, ty, CHAMP_RADIUS) || hit; } catch (_) { /* keep */ } }
          rect(pos.x, pos.y, hit.x, hit.y, 24, col, 0.18 * a, 0.82 * a);
          disc(hit.x, hit.y, hitR, col, 0.18 * a);
          ring(hit.x, hit.y, hitR, col, 0.9 * a);
          if (gr.overshoot && hit.hit) {
            const ox = hit.x + ux * Math.min(gr.overshoot, 260), oy = hit.y + uy * Math.min(gr.overshoot, 260);
            rect(hit.x, hit.y, ox, oy, 14, 0x0ac8b9, 0.12 * a, 0.52 * a);
          }
        }
      } else if (sk.type === 'arena') {
        const ar = sk.arena || {};
        const arR = ar.r || 340;
        const thick = ar.thick || 40;
        const tp = o.targetPos;
        const cx = tp ? tp.x : (pos.x + ux * Math.min(d, range));
        const cy = tp ? tp.y : (pos.y + uy * Math.min(d, range));
        const inR = Math.hypot(cx - pos.x, cy - pos.y) <= range + TARGET_CAST_SLACK;
        const tc = inR ? col : 0xff4a4a;
        disc(cx, cy, arR, tc, 0.13 * a);
        ring(cx, cy, arR, tc, 0.92 * a);
        if (arR > thick + 20) ring(cx, cy, arR - thick, 0xffffff, 0.35 * a);
        if (tp) rect(pos.x, pos.y, tp.x, tp.y, 16, tc, 0.12 * a, 0.55 * a);
      } else if (sk.type === 'summon') {
        const sm = sk.summon || {};
        const r = range ? Math.min(d, range) : 0;
        const cx = pos.x + ux * r, cy = pos.y + uy * r;
        const auraR = (sm.aura && sm.aura.radius) || sm.vision || 320;
        if (r > 32) rect(pos.x, pos.y, cx, cy, 18, col, 0.12 * a, 0.5 * a);
        disc(cx, cy, auraR, col, 0.12 * a);
        ring(cx, cy, auraR, col, 0.8 * a);
        disc(cx, cy, 34, col, 0.35 * a);
        ring(cx, cy, 38, 0xffffff, 0.9 * a);
      } else if (sk.type === 'charge') {
        const ch = sk.charge || {};
        const grabW = (ch.grabRadius || 75) * 2;
        const landR = ch.landRadius || 230;
        const endX = pos.x + ux * range, endY = pos.y + uy * range;
        rect(pos.x, pos.y, endX, endY, grabW, col, 0.18 * a, 0.78 * a);
        disc(endX, endY, landR, col, 0.2 * a);
        ring(endX, endY, landR, col, 0.92 * a);
      } else if (sk.type === 'attach') {
        const tp = o.targetPos;
        if (tp) {
          const inR = Math.hypot(tp.x - pos.x, tp.y - pos.y) <= range + TARGET_CAST_SLACK;
          const tc = inR ? col : 0xff4a4a;
          rect(pos.x, pos.y, tp.x, tp.y, 16, tc, 0.14 * a, 0.7 * a);
          disc(tp.x, tp.y, 58, tc, 0.16 * a);
          ring(tp.x, tp.y, 58, tc, 0.92 * a);
          ring(tp.x, tp.y, 82, 0xffffff, 0.42 * a);
        }
      } else if (sk.type === 'place' && sk.obj && sk.obj.kind === 'barrier') {
        const sp = sk.spend, kit = o.kit || {}, u = sp ? Math.min(Number(kit[sp.res] || 0), sp.max) : 0;
        const len = sk.obj.len * (1 + ((sp && sp.per && sp.per.radius) || 0) * u), r = Math.min(d, range), cx = pos.x + ux * r, cy = pos.y + uy * r, hl = len / 2;
        rect(cx - uy * hl, cy + ux * hl, cx + uy * hl, cy - ux * hl, sk.obj.thick || 40, col, 0.22 * a, 0.7 * a);
      } else if (sk.type === 'place' && sk.obj) {
        const r = range ? Math.min(d, range) : 0, cx = range ? pos.x + ux * r : pos.x, cy = range ? pos.y + uy * r : pos.y;
        const fp = sk.obj.r || 40;
        disc(cx, cy, fp, col, 0.22 * a); ring(cx, cy, fp, col, 0.9 * a);
        if (sk.obj.kind === 'turret') ring(cx, cy, sk.obj.range || 520, col, 0.32 * a);
      } else if (sk.type === 'shadow') {
        if (!sk.shadow || sk.shadow.mode !== 'swap') {
          const r = range ? Math.min(d, range) : d, cx = pos.x + ux * r, cy = pos.y + uy * r;
          disc(cx, cy, 30, col, 0.35 * a); ring(cx, cy, 34, col, 0.95 * a);
        }
      } else if (sk.type === 'projectile') {
        const L = range, w = width || 70, count = Math.max(1, Math.min(12, sk.count | 0 || 1));
        const spread = count > 1 ? ((sk.spread || 0) * Math.PI) / 180 : 0, base = Math.atan2(uy, ux);
        for (let i = 0; i < count; i++) {
          const an = base + (count > 1 ? (i / (count - 1) - 0.5) * spread : 0);
          rect(pos.x, pos.y, pos.x + Math.cos(an) * L, pos.y + Math.sin(an) * L, w, col, (count > 1 ? 0.1 : 0.2) * a, (count > 1 ? 0.5 : 0.75) * a);
        }
      } else if (sk.type === 'circle' || sk.type === 'zone') {
        const r = Math.min(d, range), cx = pos.x + ux * r, cy = pos.y + uy * r;
        disc(cx, cy, radius, col, (sk.type === 'zone' ? 0.22 : 0.17) * a); ring(cx, cy, radius, col, 0.85 * a);
        if (sk.inner) ring(cx, cy, sk.inner, col, 0.6 * a);
        if (sk.type === 'zone') ring(cx, cy, radius * 0.7, 0xffffff, 0.35 * a);
      } else if (sk.type === 'dash') {
        const r = Math.min(d, range), tx = pos.x + ux * r, ty = pos.y + uy * r;
        let end = { x: tx, y: ty, hit: false };
        if (nav && nav.clipMove && !sk.phase) { try { end = nav.clipMove(pos.x, pos.y, tx, ty, CHAMP_RADIUS) || end; } catch (_) { /* keep */ } }
        rect(pos.x, pos.y, end.x, end.y, 40, col, 0.2 * a, 0.7 * a); ring(end.x, end.y, 28, col, 0.9 * a); disc(end.x, end.y, 28, col, 0.25 * a);
        if (end.hit && !sk.phase) rect(end.x, end.y, tx, ty, 10, 0xff8a3c, 0.2 * a, 0.5 * a);
      } else if (sk.type === 'blink') {
        const r = Math.min(d, range), tx = pos.x + ux * r, ty = pos.y + uy * r;
        let land = { x: tx, y: ty };
        if (nav && nav.nearestFree) { try { land = nav.nearestFree(tx, ty, CHAMP_RADIUS) || land; } catch (_) { /* keep */ } }
        rect(pos.x, pos.y, land.x, land.y, 24, col, 0.15 * a, 0.6 * a); ring(land.x, land.y, 28, col, 0.9 * a); disc(land.x, land.y, 28, col, 0.25 * a);
      } else if (sk.type === 'target') {
        const tp = o.targetPos;
        if (tp) { const inR = Math.hypot(tp.x - pos.x, tp.y - pos.y) <= range + TARGET_CAST_SLACK, tc = inR ? col : 0xff4a4a; rect(pos.x, pos.y, tp.x, tp.y, 14, tc, 0.12 * a, 0.6 * a); ring(tp.x, tp.y, 44, tc, 0.85 * a); }
      } else if (radius && range) {
        disc(target.x, target.y, radius, col, 0.15 * a); ring(target.x, target.y, radius, col, 0.8 * a);
      }
    },
    dispose() {
      scene.remove(root);
      root.traverse((n) => { if (n.material) n.material.dispose(); });
      for (const g of [ringGeo, discGeo, rectGeo, outGeo, reticleCrossGeo, reticleDiaGeo]) g.dispose();
      for (const s of sectors) s.geometry.dispose();
    },
  };
  return aim;
}

export default createAim;
