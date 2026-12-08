// server/tests/nav_passability_smoke.mjs - automated geometry & navigation regression suite
// for narrow wall gap passability, NavGrid resolution/margin, moveSlide glide, Mover/OfflineSim
// parity, and Story Mode 2.0 dynamic door integrity.
// Run: node server/tests/nav_passability_smoke.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import {
  WALLS, BUSHES, CAMPS, EPIC_SPOTS, STRUCTURES, FOUNTAIN,
  MAP_W, MAP_H, CHAMP_RADIUS, MINION_RADIUS,
} from '../../shared/moba/map.js';
import {
  NAV_CELL, gridMarginFor, wallDist, wallBounds, isBlocked, segmentClear,
  findPath, pathLength, moveSlide, nearestFree, pointInPoly, createNav,
} from '../../shared/moba/nav.js';
import * as R from '../../shared/moba/rules.js';
import { Mover } from '../game/moba/Mover.js';
import { Attach } from '../game/moba/Attach.js';
import { OfflineSim } from '../../src/entities/moba/OfflineSim.js';
import { StorySim } from '../../src/story2/StorySim.js';
import f1 from '../../src/story2/floors/f1.js';
import f2 from '../../src/story2/floors/f2.js';
import f3 from '../../src/story2/floors/f3.js';
import f4 from '../../src/story2/floors/f4.js';
import f5 from '../../src/story2/floors/f5.js';

function ptSegDist2(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy;
  let t = l2 > 0 ? ((px - x1) * vx + (py - y1) * vy) / l2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const qx = x1 + vx * t, qy = y1 + vy * t;
  return { d2: (px - qx) ** 2 + (py - qy) ** 2, px, py, qx, qy };
}

function polyPolyGap(a, b) {
  let best = { d2: Infinity, ax: 0, ay: 0, bx: 0, by: 0 };
  for (let i = 0; i < a.pts.length; i++) {
    const a1 = a.pts[i], a2 = a.pts[(i + 1) % a.pts.length];
    for (let j = 0; j < b.pts.length; j++) {
      const b1 = b.pts[j], b2 = b.pts[(j + 1) % b.pts.length];
      const cands = [
        ptSegDist2(a1[0], a1[1], b1[0], b1[1], b2[0], b2[1]),
        ptSegDist2(a2[0], a2[1], b1[0], b1[1], b2[0], b2[1]),
        (() => { const q = ptSegDist2(b1[0], b1[1], a1[0], a1[1], a2[0], a2[1]); return { d2: q.d2, px: q.qx, py: q.qy, qx: q.px, qy: q.py }; })(),
        (() => { const q = ptSegDist2(b2[0], b2[1], a1[0], a1[1], a2[0], a2[1]); return { d2: q.d2, px: q.qx, py: q.qy, qx: q.px, qy: q.py }; })(),
      ];
      for (const c of cands) {
        if (c.d2 < best.d2) best = { d2: c.d2, ax: c.px, ay: c.py, bx: c.qx, by: c.qy };
      }
    }
  }
  return { gap: Math.sqrt(best.d2), ax: best.ax, ay: best.ay, bx: best.bx, by: best.by };
}

function minDistToPolyline(mx, my, x0, y0, pts) {
  let best = Infinity, lx = x0, ly = y0;
  for (const wp of pts) {
    const r = ptSegDist2(mx, my, lx, ly, wp.x, wp.y);
    if (r.d2 < best) best = r.d2;
    lx = wp.x; ly = wp.y;
  }
  return Math.sqrt(best);
}

function segsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const cr = (x1, y1, x2, y2) => x1 * y2 - y1 * x2;
  const d1 = cr(bx - ax, by - ay, cx - ax, cy - ay);
  const d2 = cr(bx - ax, by - ay, dx - ax, dy - ay);
  const d3 = cr(dx - cx, dy - cy, ax - cx, ay - cy);
  const d4 = cr(dx - cx, dy - cy, bx - cx, by - cy);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}

function segHitsAnyPolyWall(x0, y0, x1, y1) {
  for (const w of WALLS) {
    if (w.kind !== 'poly') continue;
    const pts = w.pts;
    if (pointInPoly((x0 + x1) * 0.5, (y0 + y1) * 0.5, pts)) return w.id;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      if (segsIntersect(x0, y0, x1, y1, pts[j][0], pts[j][1], pts[i][0], pts[i][1])) return w.id;
    }
  }
  return null;
}

// ── Test 1: Nav constants & minimum wall gap invariant ──
assert.equal(NAV_CELL, 40, 'NAV_CELL must be 40');
assert.equal(gridMarginFor(MINION_RADIUS), 8, 'gridMarginFor(22) === 8');
assert.equal(gridMarginFor(CHAMP_RADIUS), 7, 'gridMarginFor(30) === 7');
assert.equal(gridMarginFor(R.CI_BOT.radius), 5, 'gridMarginFor(42) === 5');

const narrowGaps = [];
let minGap = Infinity;
for (let i = 0; i < WALLS.length; i++) {
  for (let j = i + 1; j < WALLS.length; j++) {
    const a = WALLS[i], b = WALLS[j];
    const [ax0, ay0, ax1, ay1] = wallBounds(a), [bx0, by0, bx1, by1] = wallBounds(b);
    const boxD = Math.hypot(Math.max(0, Math.max(ax0 - bx1, bx0 - ax1)), Math.max(0, Math.max(ay0 - by1, by0 - ay1)));
    if (boxD > 230) continue;
    const gp = polyPolyGap(a, b);
    if (gp.gap > 1 && gp.gap < minGap) minGap = gp.gap;
    assert.ok(gp.gap <= 1 || gp.gap >= 140, `Wall gap ${a.id}-${b.id} = ${gp.gap.toFixed(1)} px must be >= 140 px`);
    if (gp.gap < 220) {
      const mx = (gp.ax + gp.bx) * 0.5, my = (gp.ay + gp.by) * 0.5;
      const vx = gp.bx - gp.ax, vy = gp.by - gp.ay, vlen = Math.hypot(vx, vy) || 1;
      narrowGaps.push({
        id: `${a.id}-${b.id}`, a, b, gap: gp.gap, mx, my,
        nx: vx / vlen, ny: vy / vlen, tx: -vy / vlen, ty: vx / vlen,
      });
    }
  }
}
assert.equal(narrowGaps.length, 50, `Expected 50 narrow gaps (< 220 px), got ${narrowGaps.length}`);

// Symmetry check: every wall has a 180-degree rotational twin
const polyKey = (pts) => pts.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).sort().join(';');
const keySet = new Set(WALLS.map((w) => polyKey(w.pts)));
for (const w of WALLS) {
  const rotKey = polyKey(w.pts.map(([x, y]) => [MAP_W - x, MAP_H - y]));
  assert.ok(keySet.has(rotKey), `${w.id} missing 180-deg rotational twin`);
}

// Camp & bush clearance sanity around trimmed w8 / w33
for (const c of CAMPS) {
  for (const idx of [8, 33]) {
    const d = wallDist(c.x, c.y, WALLS[idx]);
    assert.ok(d >= 125, `Camp ${c.id} too close to ${WALLS[idx].id}: ${d.toFixed(1)} < 125`);
  }
}
for (const b of BUSHES) {
  const bx = b.kind === 'circle' ? b.x : (b.x1 + b.x2) * 0.5;
  const by = b.kind === 'circle' ? b.y : (b.y1 + b.y2) * 0.5;
  for (const idx of [8, 33]) {
    const d = wallDist(bx, by, WALLS[idx]);
    assert.ok(d >= 10, `Bush ${b.id} clips ${WALLS[idx].id}: ${d.toFixed(1)} < 10`);
  }
}

// ── Test 2: All 50 narrow gaps passable via A* for r = 22, 30, 42 (around-corner + tangent) ──
const criticalPairs = new Set(['w3-w8', 'w28-w33', 'w2-w3', 'w27-w28', 'w10-w11', 'w35-w36', 'w8-w9', 'w33-w34']);
let aroundCornerChecks = 0;

function pickAroundCornerPair(gp, r) {
  for (const d of [140, 200, 260]) {
    for (const o1 of [-120, -80, -45, 45, 80, 120]) {
      for (const o2 of [-120, -80, -45, 45, 80, 120]) {
        const x1 = gp.mx + gp.tx * d + gp.nx * o1, y1 = gp.my + gp.ty * d + gp.ny * o1;
        const x2 = gp.mx - gp.tx * d + gp.nx * o2, y2 = gp.my - gp.ty * d + gp.ny * o2;
        if (x1 < 60 || y1 < 60 || x1 > MAP_W - 60 || y1 > MAP_H - 60) continue;
        if (x2 < 60 || y2 < 60 || x2 > MAP_W - 60 || y2 > MAP_H - 60) continue;
        if (isBlocked(x1, y1, r + 4) || isBlocked(x2, y2, r + 4)) continue;
        if (!segmentClear(x1, y1, gp.mx, gp.my, r) || !segmentClear(gp.mx, gp.my, x2, y2, r)) continue;
        if (segmentClear(x1, y1, x2, y2, r)) continue;
        return { x1, y1, x2, y2 };
      }
    }
  }
  return null;
}

for (const gp of narrowGaps) {
  for (const r of [MINION_RADIUS, CHAMP_RADIUS, R.CI_BOT.radius]) {
    const chosen = pickAroundCornerPair(gp, r);
    if (!chosen) continue;
    aroundCornerChecks++;
    const ideal = Math.hypot(gp.mx - chosen.x1, gp.my - chosen.y1) + Math.hypot(chosen.x2 - gp.mx, chosen.y2 - gp.my);
    const path = findPath(chosen.x1, chosen.y1, chosen.x2, chosen.y2, r);
    const plen = pathLength(chosen.x1, chosen.y1, path);
    const ratio = plen / ideal;
    const minMid = minDistToPolyline(gp.mx, gp.my, chosen.x1, chosen.y1, path);
    const maxRatio = (r === CHAMP_RADIUS && criticalPairs.has(gp.id)) ? 1.35 : 1.65;
    assert.ok(
      minMid < 95 && ratio <= maxRatio,
      `Gap ${gp.id} (gap=${gp.gap.toFixed(1)}px, r=${r}) detoured: ratio=${ratio.toFixed(2)}x (max ${maxRatio}x), minMid=${minMid.toFixed(1)}px`,
    );
  }
}
assert.ok(aroundCornerChecks >= 100, `Expected >= 100 around-corner gap checks, ran ${aroundCornerChecks}`);

// ── Test 3: Zero-tolerance leg clearance on 72 fountain paths + 500 random cross-map paths ──
const targets = [
  ...STRUCTURES.map((s) => ({ x: s.x + (s.team === 'blue' ? 140 : -140), y: s.y })),
  ...CAMPS.map((c) => ({ x: c.x, y: c.y })),
  ...Object.values(EPIC_SPOTS),
  ...Object.values(FOUNTAIN),
];
for (const fr of Object.values(FOUNTAIN)) {
  for (const t of targets) {
    const goal = nearestFree(t.x, t.y, CHAMP_RADIUS);
    const path = findPath(fr.x, fr.y, t.x, t.y, CHAMP_RADIUS);
    const end = path[path.length - 1];
    assert.ok(Math.hypot(end.x - goal.x, end.y - goal.y) <= 2, 'Fountain path ended off-goal');
    let ax = fr.x, ay = fr.y;
    for (const wp of path) {
      assert.ok(segmentClear(ax, ay, wp.x, wp.y, CHAMP_RADIUS - 0.5), 'Fountain path leg clipped wall');
      ax = wp.x; ay = wp.y;
    }
  }
}

let seed = 424242;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (let i = 0; i < 500; i++) {
  const a = nearestFree(rand() * MAP_W, rand() * MAP_H, CHAMP_RADIUS);
  const b = { x: rand() * MAP_W, y: rand() * MAP_H };
  const path = findPath(a.x, a.y, b.x, b.y, CHAMP_RADIUS);
  let ax = a.x, ay = a.y;
  for (const wp of path) {
    assert.ok(segmentClear(ax, ay, wp.x, wp.y, CHAMP_RADIUS - 0.5), `Random path #${i} leg clipped wall`);
    ax = wp.x; ay = wp.y;
  }
}

// ── Test 4: moveSlide concave corner glide & zero wall tunneling ──
let concaveTotal = 0, concaveSnags = 0;
for (let wi = 0; wi < 25; wi++) {
  const w = WALLS[wi], pts = w.pts, n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const v1x = p1[0] - p0[0], v1y = p1[1] - p0[1], l1 = Math.hypot(v1x, v1y) || 1;
    let n1x = -v1y / l1, n1y = v1x / l1;
    const m1x = (p0[0] + p1[0]) * 0.5, m1y = (p0[1] + p1[1]) * 0.5;
    if (wallDist(m1x + n1x * 2, m1y + n1y * 2, w) < 0) { n1x = -n1x; n1y = -n1y; }
    if ((p2[0] - p1[0]) * n1x + (p2[1] - p1[1]) * n1y <= 3) continue;
    const sx = m1x + n1x * (CHAMP_RADIUS + 1.5), sy = m1y + n1y * (CHAMP_RADIUS + 1.5);
    if (isBlocked(sx, sy, CHAMP_RADIUS)) continue;
    const tx = v1x / l1, ty = v1y / l1;
    const dirX = tx * 0.9 - n1x * 0.436, dirY = ty * 0.9 - n1y * 0.436;
    let x = sx, y = sy, stuck = 0;
    for (let k = 0; k < 10; k++) {
      const m = moveSlide(x, y, x + dirX * 18, y + dirY * 18, CHAMP_RADIUS);
      assert.equal(segHitsAnyPolyWall(x, y, m.x, m.y), null, `moveSlide crossed wall on ${w.id} v${i}`);
      assert.equal(isBlocked(m.x, m.y, CHAMP_RADIUS - 0.01), false, `moveSlide left overlap on ${w.id} v${i}`);
      if (Math.hypot(m.x - x, m.y - y) < 1.5) stuck++;
      x = m.x; y = m.y;
    }
    concaveTotal++;
    if (stuck >= 3) concaveSnags++;
  }
}
assert.ok(concaveTotal >= 90, `Expected >= 90 concave tests, got ${concaveTotal}`);
assert.ok(concaveSnags / concaveTotal < 0.05, `Concave snag rate too high: ${concaveSnags}/${concaveTotal}`);

// Perpendicular push safety across every edge of all 50 walls
for (const w of WALLS) {
  const pts = w.pts;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
    const vx = b[0] - a[0], vy = b[1] - a[1], l = Math.hypot(vx, vy) || 1;
    let nx = -vy / l, ny = vx / l;
    if (pointInPoly(mx + nx * 2, my + ny * 2, pts)) { nx = -nx; ny = -ny; }
    const sx = mx + nx * (CHAMP_RADIUS + 1), sy = my + ny * (CHAMP_RADIUS + 1);
    if (isBlocked(sx, sy, CHAMP_RADIUS)) continue;
    for (const st of [15, 30, 50, 80]) {
      const m = moveSlide(sx, sy, sx - nx * st, sy - ny * st, CHAMP_RADIUS);
      assert.equal(segHitsAnyPolyWall(sx, sy, m.x, m.y), null, `moveSlide perpendicular push crossed wall on ${w.id}`);
      assert.equal(isBlocked(m.x, m.y, CHAMP_RADIUS - 0.01), false, `moveSlide perpendicular push overlapped ${w.id}`);
    }
  }
}

// ── Test 5: Mover.move() & OfflineSim._moveAlong() end-to-end parity across the 3 fixed corridors ──
const sim = new OfflineSim({ champ: 'pixel', name: 'NavParity', emit: () => {}, lobbyMs: 0, sandbox: true });
assert.equal(sim._navR({ kind: 'siege_bot' }), R.CI_BOT.radius, 'OfflineSim._navR(siege_bot) must equal CI_BOT.radius (42)');
assert.equal(sim._navR({ champ: 'pixel' }), CHAMP_RADIUS, 'OfflineSim._navR(champ) must equal CHAMP_RADIUS (30)');

const corridorWalks = ['w3-w8', 'w2-w3', 'w10-w11'];
for (const cid of corridorWalks) {
  const gp = narrowGaps.find((g) => g.id === cid);
  assert.ok(gp, `Missing corridor ${cid}`);
  const pair = pickAroundCornerPair(gp, CHAMP_RADIUS);
  assert.ok(pair, `Could not pick around-corner pair for ${cid}`);
  const ideal = Math.hypot(gp.mx - pair.x1, gp.my - pair.y1) + Math.hypot(pair.x2 - gp.mx, pair.y2 - gp.my);

  // 5a. Server Mover.move()
  const mover = new Mover();
  const se = { x: pair.x1, y: pair.y1, radius: CHAMP_RADIUS, etype: 'champ', nav: null, navPathAt: 0 };
  let now = 1000, walkedS = 0, arrivedS = false;
  for (let tick = 0; tick < 120; tick++) {
    now += 50;
    const ox = se.x, oy = se.y;
    mover.beginTick();
    arrivedS = mover.move(se, pair.x2, pair.y2, 360, 50, now);
    walkedS += Math.hypot(se.x - ox, se.y - oy);
    if (arrivedS) break;
  }
  assert.equal(arrivedS, true, `Mover.move failed to arrive across ${cid}`);
  assert.equal(mover.stats.unstick, 0, `Mover.move needed unstick across ${cid}`);
  assert.ok(walkedS <= ideal * 1.4, `Mover.move detoured across ${cid}: ${walkedS.toFixed(0)} vs ideal ${ideal.toFixed(0)}`);

  // 5b. OfflineSim._moveAlong()
  const oe = { champ: 'pixel', x: pair.x1, y: pair.y1, _nav: null, _navKey: null, _navGoal: null };
  const goal = { x: pair.x2, y: pair.y2 };
  let walkedO = 0, arrivedO = false;
  sim.t = 1000;
  for (let tick = 0; tick < 120; tick++) {
    sim.t += 50;
    const ox = oe.x, oy = oe.y;
    arrivedO = sim._moveAlong(oe, goal, 360, 0.05, goal);
    walkedO += Math.hypot(oe.x - ox, oe.y - oy);
    if (arrivedO) break;
  }
  assert.equal(arrivedO, true, `OfflineSim._moveAlong failed to arrive across ${cid}`);
  assert.ok(walkedO <= ideal * 1.4, `OfflineSim._moveAlong detoured across ${cid}: ${walkedO.toFixed(0)} vs ideal ${ideal.toFixed(0)}`);
}

// 5c. OfflineSim._moveAlong stall recovery when cached route becomes stale/obstructed
{
  const gp = narrowGaps.find((g) => g.id === 'w3-w8');
  const oe = { champ: 'pixel', x: 1350, y: 3180, _nav: [{ x: 1600, y: 2900 }], _navKey: 'stall_test', _navGoal: { x: 1750, y: 3060 } };
  const goal = { x: 1750, y: 3060 };
  // Stale waypoint (1600, 2900) sits inside w3 -> champion hits wall, must NOT prematurely pop waypoint, then stall-replans & arrives
  sim.t = 5000;
  let arrived = false;
  for (let tick = 0; tick < 160; tick++) {
    sim.t += 50;
    arrived = sim._moveAlong(oe, goal, 360, 0.05, 'stall_test');
    if (arrived) break;
  }
  assert.equal(arrived, true, 'OfflineSim._moveAlong must recover from stale blocked waypoint via stall replan');
  assert.ok(Math.hypot(oe.x - goal.x, oe.y - goal.y) < 10, 'OfflineSim._moveAlong stall recovery must reach real goal');
}

// ── Test 6: Story Mode 2.0 f1.js room reachability & setDynamic door toggling at NAV_CELL = 40 ──
{
  const f1Nav = createNav({ walls: f1.walls, w: f1.w, h: f1.h });
  const centers = f1.rooms.map((rm) => ({ id: rm.id, x: rm.rect[0] + rm.rect[2] * 0.5, y: rm.rect[1] + rm.rect[3] * 0.5 }));
  const hall = centers.find((c) => c.id === 'hall');
  const server = centers.find((c) => c.id === 'server');
  for (const rm of centers) {
    const p = f1Nav.findPath(hall.x, hall.y, rm.x, rm.y, CHAMP_RADIUS);
    const end = p[p.length - 1];
    assert.ok(Math.hypot(end.x - rm.x, end.y - rm.y) < 5, `f1 room ${rm.id} unreachable from hall`);
  }
  const door = f1.doors.find((d) => d.id === 'd_server');
  f1Nav.setDynamic(door.id, { kind: 'seg', x1: door.x1, y1: door.y1, x2: door.x2, y2: door.y2, w: 60 });
  const closedPath = f1Nav.findPath(hall.x, hall.y, server.x, server.y, CHAMP_RADIUS);
  const closedEnd = closedPath[closedPath.length - 1];
  assert.ok(Math.hypot(closedEnd.x - server.x, closedEnd.y - server.y) > 200, 'Closed f1 door must block route into Server Room');
  f1Nav.setDynamic(door.id, null);
  const openPath = f1Nav.findPath(hall.x, hall.y, server.x, server.y, CHAMP_RADIUS);
  const openEnd = openPath[openPath.length - 1];
  assert.ok(Math.hypot(openEnd.x - server.x, openEnd.y - server.y) < 5, 'Reopened f1 door must restore route into Server Room');
}

// ── Test 7: Attach._place wall-clamp safety & order clearing ──
{
  const attach = new Attach({});
  const aide = { id: 'aide', x: 1000, y: 1000, nav: { i: 0 }, order: { type: 'move', x: 1200, y: 1200 }, atkTarget: 'u1' };
  // Host hugging map border wall
  const borderHost = { id: 'host1', x: CHAMP_RADIUS + 2, y: CHAMP_RADIUS + 2, faceX: 1, faceY: 0 };
  attach._place(aide, borderHost, { offset: 80 });
  assert.equal(isBlocked(aide.x, aide.y, CHAMP_RADIUS), false, 'Attach._place must keep Aide out of map border wall');
  // Host hugging interior polygon wall edge (w4)
  const w4 = WALLS[4];
  const p0 = w4.pts[0], p1 = w4.pts[1];
  const mx = (p0[0] + p1[0]) * 0.5, my = (p0[1] + p1[1]) * 0.5;
  const vx = p1[0] - p0[0], vy = p1[1] - p0[1], vl = Math.hypot(vx, vy) || 1;
  let nx = -vy / vl, ny = vx / vl;
  if (pointInPoly(mx + nx * 2, my + ny * 2, w4.pts)) { nx = -nx; ny = -ny; }
  const wallHost = { id: 'host2', x: mx + nx * (CHAMP_RADIUS + 4), y: my + ny * (CHAMP_RADIUS + 4), faceX: nx, faceY: ny };
  if (!isBlocked(wallHost.x, wallHost.y, CHAMP_RADIUS)) {
    attach._place(aide, wallHost, { offset: 85 });
    assert.equal(isBlocked(aide.x, aide.y, CHAMP_RADIUS), false, 'Attach._place must keep Aide out of interior polygon wall');
  }
}

// ── Test 8: Dynamic solid barrier tangent-glide & zero-stall recovery (Mover + OfflineSim parity) ──
{
  // A 240px-wide barrier centered at (2850, 3150) perpendicular to the NE mid-lane vector (1, -1)/sqrt2
  const bx1 = 2765, by1 = 3065, bx2 = 2935, by2 = 3235, bHalf = 22 + CHAMP_RADIUS * 0.8;
  const pushBarrier = (ent) => {
    const seg = ptSegDist2(ent.x, ent.y, bx1, by1, bx2, by2);
    const d = Math.sqrt(seg.d2);
    if (d < bHalf) {
      let nx = ent.x - seg.qx, ny = ent.y - seg.qy;
      const l = Math.hypot(nx, ny) || 1;
      ent.x = seg.qx + (nx / l) * (bHalf + 1);
      ent.y = seg.qy + (ny / l) * (bHalf + 1);
    }
  };
  // 8a. Server Mover.move()
  const mover = new Mover();
  const se = { x: 2680, y: 3320, radius: CHAMP_RADIUS, etype: 'champ', nav: null, navPathAt: 0 };
  let now = 10000, arrivedS = false, maxStallMsS = 0, anX = se.x, anY = se.y, anAt = now;
  for (let tick = 0; tick < 120; tick++) {
    now += 50;
    mover.beginTick();
    arrivedS = mover.move(se, 3050, 2950, 350, 50, now);
    pushBarrier(se);
    if (Math.hypot(se.x - anX, se.y - anY) > 20) { anX = se.x; anY = se.y; anAt = now; }
    else maxStallMsS = Math.max(maxStallMsS, now - anAt);
    if (arrivedS) break;
  }
  assert.equal(arrivedS, true, 'Mover must glide around a dynamic solid barrier and arrive at goal');
  assert.equal(mover.stats.unstick, 0, 'Mover dynamic barrier glide must need 0 unstick hops');
  assert.ok(maxStallMsS < 1500, `Mover stalled too long against dynamic barrier: ${maxStallMsS}ms`);

  // 8b. OfflineSim._moveAlong()
  const oe = { champ: 'wire', x: 2680, y: 3320, _nav: null, _navKey: null, _navGoal: null };
  const goal = { x: 3050, y: 2950 };
  sim.t = 20000;
  let arrivedO = false, maxStallMsO = 0;
  anX = oe.x; anY = oe.y; anAt = sim.t;
  for (let tick = 0; tick < 120; tick++) {
    sim.t += 50;
    arrivedO = sim._moveAlong(oe, goal, 350, 0.05, 'barrier_test');
    pushBarrier(oe);
    if (Math.hypot(oe.x - anX, oe.y - anY) > 20) { anX = oe.x; anY = oe.y; anAt = sim.t; }
    else maxStallMsO = Math.max(maxStallMsO, sim.t - anAt);
    if (arrivedO) break;
  }
  assert.equal(arrivedO, true, 'OfflineSim._moveAlong must glide around a dynamic solid barrier and arrive at goal');
  assert.ok(maxStallMsO < 1500, `OfflineSim stalled too long against dynamic barrier: ${maxStallMsO}ms`);
}

// ── Test 9: StorySim kit/trap/object/activeProj ticks & _clearFloor object cleanup ──
{
  const f1Nav = createNav({ walls: f1.walls, w: f1.w, h: f1.h });
  const world = { w: f1.w, h: f1.h, nav: f1Nav, fountain: { blue: f1.spawn, red: f1.spawn }, bushAt: () => '', bushes: [] };
  const story = new StorySim({ floor: f1, world, champ: 'ops', name: 'NavSmoke', emit: () => {} });
  story.update(16, story.t + 100);
  const me = story.state.champions.get(story.localId);
  story._traps.push({ tid: 't_smoke', owner: me, team: 'blue', x: me.x + 300, y: me.y, r: 50, armedAt: story.t, until: story.t + 40, color: 0xff0000, onHit: () => {} });
  story._activeProjs.push({ x: me.x, y: me.y, dx: 1, dy: 0, speed: 500, left: 10, endAt: story.t + 500 });
  story._objs.push({ oid: 'o_smoke', kind: 'pin', owner: story.localId, team: 'blue', x: me.x + 120, y: me.y, r: 30, until: story.t + 50000 });
  story.update(50, story.t + 100);
  assert.equal(story._traps.length, 0, 'StorySim.update must tick and expire traps');
  assert.equal(story._activeProjs.length, 0, 'StorySim.update must step and expire active projectiles');
  story._clearFloor();
  assert.equal(story._objs.length, 0, 'StorySim._clearFloor must remove all placed objects');
}

// ── Test 10: Story Mode 2.0 f2.js (1F Open Office) reachability & dynamic lock-in/red-keycard doors ──
{
  assert.equal(f2.id, 'f2', 'f2.id must be f2');
  assert.equal(f2.rooms.length, 7, 'f2 must declare 7 rooms');
  assert.equal(f2.exit?.guardRoom, 'warroom', 'f2.exit.guardRoom must be warroom');
  for (const rm of f2.rooms) {
    assert.ok(Array.isArray(rm.sign) && rm.sign.length === 3, `f2 room ${rm.id} must define sign:[l1,l2,col]`);
  }
  const f2Nav = createNav({ walls: f2.walls, w: f2.w, h: f2.h });
  const centers = f2.rooms.map((rm) => ({ id: rm.id, x: rm.rect[0] + rm.rect[2] * 0.5, y: rm.rect[1] + rm.rect[3] * 0.5 }));
  const corridor = centers.find((c) => c.id === 'corridor');
  const qalab = centers.find((c) => c.id === 'qalab');
  const warroom = centers.find((c) => c.id === 'warroom');
  assert.ok(corridor && qalab && warroom, 'f2 must have corridor, qalab, and warroom');

  assert.equal(f2Nav.isBlocked(f2.spawn.x, f2.spawn.y, CHAMP_RADIUS), false, 'f2 spawn must be walkable');
  assert.equal(f2Nav.isBlocked(f2.breakRoom.x, f2.breakRoom.y, CHAMP_RADIUS), false, 'f2 breakRoom must be walkable');
  assert.equal(f2Nav.isBlocked(f2.exit.x, f2.exit.y, CHAMP_RADIUS), false, 'f2 exit must be walkable');

  for (const rm of centers) {
    const p = f2Nav.findPath(corridor.x, corridor.y, rm.x, rm.y, CHAMP_RADIUS);
    const end = p[p.length - 1];
    assert.ok(Math.hypot(end.x - rm.x, end.y - rm.y) < 5, `f2 room ${rm.id} unreachable from corridor`);
  }
  const pExit = f2Nav.findPath(f2.spawn.x, f2.spawn.y, f2.exit.x, f2.exit.y, CHAMP_RADIUS);
  const endExit = pExit[pExit.length - 1];
  assert.ok(Math.hypot(endExit.x - f2.exit.x, endExit.y - f2.exit.y) < 5, 'f2 exit must be reachable from spawn when doors open');

  const dQa = f2.doors.find((d) => d.id === 'd_qalab' && d.kind === 'lockin');
  const dWar = f2.doors.find((d) => d.id === 'd_warroom' && d.kind === 'keycard' && d.key === 'red');
  assert.ok(dQa && dWar, 'f2 must define lockin d_qalab and red keycard d_warroom');

  // QA Lab lock-in seal & reopen
  f2Nav.setDynamic(dQa.id, { kind: 'seg', x1: dQa.x1, y1: dQa.y1, x2: dQa.x2, y2: dQa.y2, w: 60 });
  const qaClosed = f2Nav.findPath(corridor.x, corridor.y, qalab.x, qalab.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(qaClosed[qaClosed.length - 1].x - qalab.x, qaClosed[qaClosed.length - 1].y - qalab.y) > 200, 'Closed d_qalab must block route into QA Lab');
  f2Nav.setDynamic(dQa.id, null);
  const qaOpen = f2Nav.findPath(corridor.x, corridor.y, qalab.x, qalab.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(qaOpen[qaOpen.length - 1].x - qalab.x, qaOpen[qaOpen.length - 1].y - qalab.y) < 5, 'Reopened d_qalab must restore route into QA Lab');

  // War Room red keycard seal & reopen
  f2Nav.setDynamic(dWar.id, { kind: 'seg', x1: dWar.x1, y1: dWar.y1, x2: dWar.x2, y2: dWar.y2, w: 60 });
  const warClosed = f2Nav.findPath(corridor.x, corridor.y, warroom.x, warroom.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(warClosed[warClosed.length - 1].x - warroom.x, warClosed[warClosed.length - 1].y - warroom.y) > 200, 'Locked d_warroom must block route into War Room');
  f2Nav.setDynamic(dWar.id, null);
  const warOpen = f2Nav.findPath(corridor.x, corridor.y, f2.exit.x, f2.exit.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(warOpen[warOpen.length - 1].x - f2.exit.x, warOpen[warOpen.length - 1].y - f2.exit.y) < 5, 'Unlocked d_warroom must restore route to Floor 2 exit');
}

// ── Test 11: Story Mode 2.0 f3.js (2F Meeting Room Maze / CI-CD Pipeline Deck) reachability & doors ──
{
  assert.equal(f3.id, 'f3', 'f3.id must be f3');
  assert.equal(f3.rooms.length, 7, 'f3 must declare 7 rooms');
  assert.equal(f3.exit?.guardRoom, 'pipeline', 'f3.exit.guardRoom must be pipeline');
  for (const rm of f3.rooms) {
    assert.ok(Array.isArray(rm.sign) && rm.sign.length === 3, `f3 room ${rm.id} must define sign:[l1,l2,col]`);
  }
  const f3Nav = createNav({ walls: f3.walls, w: f3.w, h: f3.h });
  const centers = f3.rooms.map((rm) => ({ id: rm.id, x: rm.rect[0] + rm.rect[2] * 0.5, y: rm.rect[1] + rm.rect[3] * 0.5 }));
  const corridor = centers.find((c) => c.id === 'cicorridor');
  const staging = centers.find((c) => c.id === 'staging');
  const pipeline = centers.find((c) => c.id === 'pipeline');
  assert.ok(corridor && staging && pipeline, 'f3 must have cicorridor, staging, and pipeline');

  assert.equal(f3Nav.isBlocked(f3.spawn.x, f3.spawn.y, CHAMP_RADIUS), false, 'f3 spawn must be walkable');
  assert.equal(f3Nav.isBlocked(f3.breakRoom.x, f3.breakRoom.y, CHAMP_RADIUS), false, 'f3 breakRoom must be walkable');
  assert.equal(f3Nav.isBlocked(f3.exit.x, f3.exit.y, CHAMP_RADIUS), false, 'f3 exit must be walkable');

  for (const rm of centers) {
    const p = f3Nav.findPath(corridor.x, corridor.y, rm.x, rm.y, CHAMP_RADIUS);
    const end = p[p.length - 1];
    assert.ok(Math.hypot(end.x - rm.x, end.y - rm.y) < 5, `f3 room ${rm.id} unreachable from cicorridor`);
  }
  const pExit = f3Nav.findPath(f3.spawn.x, f3.spawn.y, f3.exit.x, f3.exit.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(pExit[pExit.length - 1].x - f3.exit.x, pExit[pExit.length - 1].y - f3.exit.y) < 5, 'f3 exit must be reachable from spawn when doors open');

  const dStg = f3.doors.find((d) => d.id === 'd_staging' && d.kind === 'lockin');
  const dPipe = f3.doors.find((d) => d.id === 'd_pipeline' && d.kind === 'keycard' && d.key === 'gold');
  assert.ok(dStg && dPipe, 'f3 must define lockin d_staging and gold keycard d_pipeline');

  f3Nav.setDynamic(dStg.id, { kind: 'seg', x1: dStg.x1, y1: dStg.y1, x2: dStg.x2, y2: dStg.y2, w: 60 });
  const stgClosed = f3Nav.findPath(corridor.x, corridor.y, staging.x, staging.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(stgClosed[stgClosed.length - 1].x - staging.x, stgClosed[stgClosed.length - 1].y - staging.y) > 200, 'Closed d_staging must block route into Staging Sandbox');
  f3Nav.setDynamic(dStg.id, null);
  const stgOpen = f3Nav.findPath(corridor.x, corridor.y, staging.x, staging.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(stgOpen[stgOpen.length - 1].x - staging.x, stgOpen[stgOpen.length - 1].y - staging.y) < 5, 'Reopened d_staging must restore route into Staging Sandbox');

  f3Nav.setDynamic(dPipe.id, { kind: 'seg', x1: dPipe.x1, y1: dPipe.y1, x2: dPipe.x2, y2: dPipe.y2, w: 60 });
  const pipeClosed = f3Nav.findPath(corridor.x, corridor.y, pipeline.x, pipeline.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(pipeClosed[pipeClosed.length - 1].x - pipeline.x, pipeClosed[pipeClosed.length - 1].y - pipeline.y) > 200, 'Locked d_pipeline must block route into Production Pipeline Deck');
  f3Nav.setDynamic(dPipe.id, null);
  const pipeOpen = f3Nav.findPath(corridor.x, corridor.y, f3.exit.x, f3.exit.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(pipeOpen[pipeOpen.length - 1].x - f3.exit.x, pipeOpen[pipeOpen.length - 1].y - f3.exit.y) < 5, 'Unlocked d_pipeline must restore route to Floor 3 exit');
}

// ── Test 12: Story Mode 2.0 f4.js (3F QA Lab / Zero-Day Audit Vault) reachability & doors ──
{
  assert.equal(f4.id, 'f4', 'f4.id must be f4');
  assert.equal(f4.rooms.length, 7, 'f4 must declare 7 rooms');
  assert.equal(f4.exit?.guardRoom, 'auditvault', 'f4.exit.guardRoom must be auditvault');
  for (const rm of f4.rooms) {
    assert.ok(Array.isArray(rm.sign) && rm.sign.length === 3, `f4 room ${rm.id} must define sign:[l1,l2,col]`);
  }
  const f4Nav = createNav({ walls: f4.walls, w: f4.w, h: f4.h });
  const centers = f4.rooms.map((rm) => ({ id: rm.id, x: rm.rect[0] + rm.rect[2] * 0.5, y: rm.rect[1] + rm.rect[3] * 0.5 }));
  const corridor = centers.find((c) => c.id === 'stresshall');
  const quarantine = centers.find((c) => c.id === 'quarantine');
  const auditvault = centers.find((c) => c.id === 'auditvault');
  assert.ok(corridor && quarantine && auditvault, 'f4 must have stresshall, quarantine, and auditvault');

  assert.equal(f4Nav.isBlocked(f4.spawn.x, f4.spawn.y, CHAMP_RADIUS), false, 'f4 spawn must be walkable');
  assert.equal(f4Nav.isBlocked(f4.breakRoom.x, f4.breakRoom.y, CHAMP_RADIUS), false, 'f4 breakRoom must be walkable');
  assert.equal(f4Nav.isBlocked(f4.exit.x, f4.exit.y, CHAMP_RADIUS), false, 'f4 exit must be walkable');

  for (const rm of centers) {
    const p = f4Nav.findPath(corridor.x, corridor.y, rm.x, rm.y, CHAMP_RADIUS);
    const end = p[p.length - 1];
    assert.ok(Math.hypot(end.x - rm.x, end.y - rm.y) < 5, `f4 room ${rm.id} unreachable from stresshall`);
  }
  const pExit = f4Nav.findPath(f4.spawn.x, f4.spawn.y, f4.exit.x, f4.exit.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(pExit[pExit.length - 1].x - f4.exit.x, pExit[pExit.length - 1].y - f4.exit.y) < 5, 'f4 exit must be reachable from spawn when doors open');

  const dQuar = f4.doors.find((d) => d.id === 'd_quarantine' && d.kind === 'lockin');
  const dVault = f4.doors.find((d) => d.id === 'd_auditvault' && d.kind === 'keycard' && d.key === 'purple');
  assert.ok(dQuar && dVault, 'f4 must define lockin d_quarantine and purple keycard d_auditvault');

  f4Nav.setDynamic(dQuar.id, { kind: 'seg', x1: dQuar.x1, y1: dQuar.y1, x2: dQuar.x2, y2: dQuar.y2, w: 60 });
  const quarClosed = f4Nav.findPath(corridor.x, corridor.y, quarantine.x, quarantine.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(quarClosed[quarClosed.length - 1].x - quarantine.x, quarClosed[quarClosed.length - 1].y - quarantine.y) > 200, 'Closed d_quarantine must block route into Quarantine Vault');
  f4Nav.setDynamic(dQuar.id, null);
  const quarOpen = f4Nav.findPath(corridor.x, corridor.y, quarantine.x, quarantine.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(quarOpen[quarOpen.length - 1].x - quarantine.x, quarOpen[quarOpen.length - 1].y - quarantine.y) < 5, 'Reopened d_quarantine must restore route into Quarantine Vault');

  f4Nav.setDynamic(dVault.id, { kind: 'seg', x1: dVault.x1, y1: dVault.y1, x2: dVault.x2, y2: dVault.y2, w: 60 });
  const vaultClosed = f4Nav.findPath(corridor.x, corridor.y, auditvault.x, auditvault.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(vaultClosed[vaultClosed.length - 1].x - auditvault.x, vaultClosed[vaultClosed.length - 1].y - auditvault.y) > 200, 'Locked d_auditvault must block route into Audit Vault');
  f4Nav.setDynamic(dVault.id, null);
  const vaultOpen = f4Nav.findPath(corridor.x, corridor.y, f4.exit.x, f4.exit.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(vaultOpen[vaultOpen.length - 1].x - f4.exit.x, vaultOpen[vaultOpen.length - 1].y - f4.exit.y) < 5, 'Unlocked d_auditvault must restore route to Floor 4 exit');
}

// ── Test 13: Story Mode 2.0 f5.js (Rooftop Data Center — GRAND FINALE) reachability & doors ──
{
  assert.equal(f5.id, 'f5', 'f5.id must be f5');
  assert.equal(f5.finale, true, 'f5.finale must be true');
  assert.equal(f5.rooms.length, 7, 'f5 must declare 7 rooms');
  assert.equal(f5.exit?.guardRoom, 'prodcore', 'f5.exit.guardRoom must be prodcore');
  for (const rm of f5.rooms) {
    assert.ok(Array.isArray(rm.sign) && rm.sign.length === 3, `f5 room ${rm.id} must define sign:[l1,l2,col]`);
  }
  const f5Nav = createNav({ walls: f5.walls, w: f5.w, h: f5.h });
  const centers = f5.rooms.map((rm) => ({ id: rm.id, x: rm.rect[0] + rm.rect[2] * 0.5, y: rm.rect[1] + rm.rect[3] * 0.5 }));
  const corridor = centers.find((c) => c.id === 'backbone');
  const cluster = centers.find((c) => c.id === 'cluster');
  const prodcore = centers.find((c) => c.id === 'prodcore');
  assert.ok(corridor && cluster && prodcore, 'f5 must have backbone, cluster, and prodcore');

  assert.equal(f5Nav.isBlocked(f5.spawn.x, f5.spawn.y, CHAMP_RADIUS), false, 'f5 spawn must be walkable');
  assert.equal(f5Nav.isBlocked(f5.breakRoom.x, f5.breakRoom.y, CHAMP_RADIUS), false, 'f5 breakRoom must be walkable');
  assert.equal(f5Nav.isBlocked(f5.exit.x, f5.exit.y, CHAMP_RADIUS), false, 'f5 exit must be walkable');

  for (const rm of centers) {
    const p = f5Nav.findPath(corridor.x, corridor.y, rm.x, rm.y, CHAMP_RADIUS);
    const end = p[p.length - 1];
    assert.ok(Math.hypot(end.x - rm.x, end.y - rm.y) < 5, `f5 room ${rm.id} unreachable from backbone`);
  }
  const pExit = f5Nav.findPath(f5.spawn.x, f5.spawn.y, f5.exit.x, f5.exit.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(pExit[pExit.length - 1].x - f5.exit.x, pExit[pExit.length - 1].y - f5.exit.y) < 5, 'f5 exit must be reachable from spawn when doors open');

  const dCluster = f5.doors.find((d) => d.id === 'd_cluster' && d.kind === 'lockin');
  const dProd = f5.doors.find((d) => d.id === 'd_prodcore' && d.kind === 'keycard' && d.key === 'cyan');
  assert.ok(dCluster && dProd, 'f5 must define lockin d_cluster and cyan keycard d_prodcore');

  f5Nav.setDynamic(dCluster.id, { kind: 'seg', x1: dCluster.x1, y1: dCluster.y1, x2: dCluster.x2, y2: dCluster.y2, w: 60 });
  const clClosed = f5Nav.findPath(corridor.x, corridor.y, cluster.x, cluster.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(clClosed[clClosed.length - 1].x - cluster.x, clClosed[clClosed.length - 1].y - cluster.y) > 200, 'Closed d_cluster must block route into Cluster Core');
  f5Nav.setDynamic(dCluster.id, null);
  const clOpen = f5Nav.findPath(corridor.x, corridor.y, cluster.x, cluster.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(clOpen[clOpen.length - 1].x - cluster.x, clOpen[clOpen.length - 1].y - cluster.y) < 5, 'Reopened d_cluster must restore route into Cluster Core');

  f5Nav.setDynamic(dProd.id, { kind: 'seg', x1: dProd.x1, y1: dProd.y1, x2: dProd.x2, y2: dProd.y2, w: 60 });
  const prodClosed = f5Nav.findPath(corridor.x, corridor.y, prodcore.x, prodcore.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(prodClosed[prodClosed.length - 1].x - prodcore.x, prodClosed[prodClosed.length - 1].y - prodcore.y) > 200, 'Locked d_prodcore must block route into Production Mainframe');
  f5Nav.setDynamic(dProd.id, null);
  const prodOpen = f5Nav.findPath(corridor.x, corridor.y, f5.exit.x, f5.exit.y, CHAMP_RADIUS);
  assert.ok(Math.hypot(prodOpen[prodOpen.length - 1].x - f5.exit.x, prodOpen[prodOpen.length - 1].y - f5.exit.y) < 5, 'Unlocked d_prodcore must restore route to Floor 5 finale exit');
}

console.log(`nav_passability_smoke: OK (minGap=${minGap.toFixed(1)}px, 50/50 gaps, ${aroundCornerChecks} around-corner checks, concaveSnags=${concaveSnags}/${concaveTotal}, Mover+OfflineSim+Attach+Barrier+Story2(F1+F2+F3+F4+F5) verified)`);
