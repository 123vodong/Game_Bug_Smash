// shared/moba/nav.js — wall collision + pathfinding for Team Mode.
// Pure functions over map.js WALLS; imported by the server (authoritative
// movement, bots, dashes) and the client (OfflineSim, aim previews).
//
//   isBlocked(x, y, r)              circle of radius r overlaps a wall?
//   pushOut(x, y, r)                → {x, y} nearest position not overlapping any wall (slide/resolve)
//   segmentClear(x0, y0, x1, y1, r) a circle of radius r can travel the straight segment?
//   clipMove(x0, y0, x1, y1, r)     → {x, y, hit} farthest free point along the segment (dash/knockback)
//   nearestFree(x, y, r)            → {x, y} closest free spot (blink landing, clicks inside walls)
//   findPath(x0, y0, x1, y1, r)     → [{x, y}, …] waypoints AFTER the start, ending at the goal
//                                     (or at nearestFree(goal)). Straight line when clear (no A*).
//
// Grid A* (CELL px, 8-neighbour, no corner cutting) + line-of-sight smoothing.
// The grid is built once per radius on first use (~10k cells).
//
// 2026-11-25 (Story Mode 2.0): createNav({ walls, w, h }) builds the same API over any wall list
// (story floors). nav.setDynamic(id, wall | null) adds / removes one wall at runtime (a door
// closing / opening) and re-checks only the cached A* grid cells around it. The module-level
// exports below are the 5v5 map's instance: same walls, same algorithm, same results as before.
import { MAP_W, MAP_H, WALLS, distToSeg } from './map.js';

export const NAV_CELL = 40;
const EPS = 0.5;
const VIS_WINDOW = Math.max(4, Math.ceil(240 / NAV_CELL)); // preserve +/-240 px world-space cell search radius
const OPEN_BFS_DEPTH = Math.ceil(1200 / NAV_CELL);

/** Exact minimal integer inflation so orthogonal NAV_CELL steps never graze a wall corner. */
export function gridMarginFor(r) {
  const rad = Math.max(0, r || 0);
  return Math.ceil(Math.hypot(rad, NAV_CELL * 0.5) - rad);
}

const BUCKET_CELL = 240;

// ── primitive distances (independent of any wall list) ──
function rectDist2(px, py, w) {
  const dx = px < w.x ? w.x - px : (px > w.x + w.w ? px - (w.x + w.w) : 0);
  const dy = py < w.y ? w.y - py : (py > w.y + w.h ? py - (w.y + w.h) : 0);
  return dx * dx + dy * dy;
}
function rectDist(px, py, w) {
  return Math.sqrt(rectDist2(px, py, w));
}
/** Ray-casting even-odd point-in-polygon test for [[x, y], ...]. */
export function pointInPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
const _edgeOut = { d: 0, cx: 0, cy: 0, nx: 0, ny: 1 };
function polyEdgeDistInto(px, py, pts, out) {
  const n = pts ? pts.length : 0;
  if (n < 3) {
    out.d = 1e9; out.cx = px; out.cy = py; out.nx = 0; out.ny = 1;
    return out;
  }
  let bestD2 = Infinity, cx = pts[0][0], cy = pts[0][1], bestVx = 0, bestVy = 0, bestLen2 = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = pts[j][0], ay = pts[j][1], bx = pts[i][0], by = pts[i][1];
    const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy;
    let t = len2 > 0 ? ((px - ax) * vx + (py - ay) * vy) / len2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const qx = ax + vx * t, qy = ay + vy * t;
    const dx = px - qx, dy = py - qy;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2; cx = qx; cy = qy; bestVx = vx; bestVy = vy; bestLen2 = len2;
    }
  }
  out.d = Math.sqrt(bestD2);
  out.cx = cx;
  out.cy = cy;
  if (bestD2 < Infinity) {
    const len = Math.sqrt(bestLen2) || 1;
    out.nx = -bestVy / len;
    out.ny = bestVx / len;
  } else {
    out.nx = 0;
    out.ny = 1;
  }
  return out;
}
function polyEdgeDist(px, py, pts) {
  const o = polyEdgeDistInto(px, py, pts, _edgeOut);
  return { d: o.d, cx: o.cx, cy: o.cy, nx: o.nx, ny: o.ny };
}
function polyEdgeDist2(px, py, pts) {
  const n = pts ? pts.length : 0;
  if (n < 3) return 1e18;
  let bestD2 = Infinity;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = pts[j][0], ay = pts[j][1], bx = pts[i][0], by = pts[i][1];
    const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy;
    let t = len2 > 0 ? ((px - ax) * vx + (py - ay) * vy) / len2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const dx = px - (ax + vx * t), dy = py - (ay + vy * t);
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) bestD2 = d2;
  }
  return bestD2;
}
function polyDist(px, py, pts) {
  const n = pts ? pts.length : 0;
  if (n < 3) return 1e9;
  const d = Math.sqrt(polyEdgeDist2(px, py, pts));
  return pointInPoly(px, py, pts) ? -d : d;
}
/** Distance from a point to a wall's surface (≤ 0 inside a circle / seg / poly; 0 inside a rect). */
export function wallDist(px, py, w) {
  if (w.kind === 'poly') return polyDist(px, py, w.pts);
  if (w.kind === 'circle') {
    const dx = px - w.x, dy = py - w.y;
    return Math.sqrt(dx * dx + dy * dy) - w.r;
  }
  if (w.kind === 'seg') return distToSeg(px, py, w.x1, w.y1, w.x2, w.y2) - w.w / 2;
  return rectDist(px, py, w);
}
/** Axis-aligned bounds of a wall: [x0, y0, x1, y1]. */
export function wallBounds(w) {
  if (w.kind === 'poly') {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of w.pts) {
      if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1];
      if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1];
    }
    return [x0, y0, x1, y1];
  }
  if (w.kind === 'circle') return [w.x - w.r, w.y - w.r, w.x + w.r, w.y + w.r];
  if (w.kind === 'seg') {
    const h = w.w / 2;
    return [Math.min(w.x1, w.x2) - h, Math.min(w.y1, w.y2) - h, Math.max(w.x1, w.x2) + h, Math.max(w.y1, w.y2) + h];
  }
  return [w.x, w.y, w.x + w.w, w.y + w.h];
}
const cross = (ax, ay, bx, by) => ax * by - ay * bx;
/** Do segments AB and CD intersect? */
function segsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1 = cross(bx - ax, by - ay, cx - ax, cy - ay), d2 = cross(bx - ax, by - ay, dx - ax, dy - ay);
  const d3 = cross(dx - cx, dy - cy, ax - cx, ay - cy), d4 = cross(dx - cx, dy - cy, bx - cx, by - cy);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}
function distToSeg2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) {
    const ex = px - ax, ey = py - ay;
    return ex * ex + ey * ey;
  }
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const ex = px - (ax + t * dx), ey = py - (ay + t * dy);
  return ex * ex + ey * ey;
}
function segSegDist2(ax, ay, bx, by, cx, cy, dx, dy) {
  if (segsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) return 0;
  const d1 = distToSeg2(ax, ay, cx, cy, dx, dy);
  const d2 = distToSeg2(bx, by, cx, cy, dx, dy);
  const d3 = distToSeg2(cx, cy, ax, ay, bx, by);
  const d4 = distToSeg2(dx, dy, ax, ay, bx, by);
  let m = d1 < d2 ? d1 : d2;
  if (d3 < m) m = d3;
  if (d4 < m) m = d4;
  return m;
}
function segSegDist(ax, ay, bx, by, cx, cy, dx, dy) {
  return Math.sqrt(segSegDist2(ax, ay, bx, by, cx, cy, dx, dy));
}

/** Liang–Barsky: does segment (x0,y0)→(x1,y1) touch the rect? */
function segHitsRect(x0, y0, x1, y1, w) {
  const dx = x1 - x0, dy = y1 - y0;
  let t0 = 0, t1 = 1;
  if (dx === 0) {
    if (x0 < w.x || x0 > w.x + w.w) return false;
  } else {
    let t = (x0 - w.x) / -dx;
    if (-dx < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
    t = (w.x + w.w - x0) / dx;
    if (dx < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  if (dy === 0) {
    if (y0 < w.y || y0 > w.y + w.h) return false;
  } else {
    let t = (y0 - w.y) / -dy;
    if (-dy < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
    t = (w.y + w.h - y0) / dy;
    if (dy < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}
/** Exact distance between a segment and a wall (0 if they touch/overlap; < 0 never for rects). */
function segWallDist(x0, y0, x1, y1, w) {
  if (w.kind === 'poly') {
    const pts = w.pts;
    if (!pts || pts.length < 3) return Infinity;
    if (pointInPoly(x0, y0, pts) || pointInPoly(x1, y1, pts)) return 0;
    let best2 = Infinity;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const d2 = segSegDist2(x0, y0, x1, y1, pts[j][0], pts[j][1], pts[i][0], pts[i][1]);
      if (d2 === 0) return 0;
      if (d2 < best2) best2 = d2;
    }
    return Math.sqrt(best2);
  }
  if (w.kind === 'circle') return Math.sqrt(distToSeg2(w.x, w.y, x0, y0, x1, y1)) - w.r;
  if (w.kind === 'seg') return Math.sqrt(segSegDist2(x0, y0, x1, y1, w.x1, w.y1, w.x2, w.y2)) - w.w / 2;
  if (segHitsRect(x0, y0, x1, y1, w)) return 0;
  // Disjoint convex shapes: the minimum is at a segment endpoint or a rect corner.
  let d2 = Math.min(rectDist2(x0, y0, w), rectDist2(x1, y1, w));
  const rx0 = w.x, ry0 = w.y, rx1 = w.x + w.w, ry1 = w.y + w.h;
  d2 = Math.min(d2, distToSeg2(rx0, ry0, x0, y0, x1, y1));
  d2 = Math.min(d2, distToSeg2(rx1, ry0, x0, y0, x1, y1));
  d2 = Math.min(d2, distToSeg2(rx0, ry1, x0, y0, x1, y1));
  d2 = Math.min(d2, distToSeg2(rx1, ry1, x0, y0, x1, y1));
  return Math.sqrt(d2);
}

const fin2 = (a, b) => Number.isFinite(a) && Number.isFinite(b);
const fin4 = (a, b, c, d) => Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d);
const SQ2 = Math.SQRT2;
const NEI = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, SQ2], [1, -1, SQ2], [-1, 1, SQ2], [-1, -1, SQ2]];

/** Total length of a path from (x0,y0) through the waypoints. */
export function pathLength(x0, y0, pts) {
  let len = 0, ax = x0, ay = y0;
  for (const p of pts) { len += Math.hypot(p.x - ax, p.y - ay); ax = p.x; ay = p.y; }
  return len;
}

function pointWallBlocked(x, y, r, rad, m) {
  if (x + rad < m.x0 || x - rad > m.x1 || y + rad < m.y0 || y - rad > m.y1) return false;
  const w = m.w;
  if (w.kind === 'poly') {
    const pts = w.pts;
    const n = pts ? pts.length : 0;
    if (n < 3) return false;
    const inBox = x >= m.x0 && x <= m.x1 && y >= m.y0 && y <= m.y1;
    if (inBox && pointInPoly(x, y, pts)) {
      if (r > 0) return true;
      return Math.sqrt(polyEdgeDist2(x, y, pts)) > -r;
    }
    if (r <= 0) return false;
    const r2 = r * r;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = pts[j][0], ay = pts[j][1], bx = pts[i][0], by = pts[i][1];
      const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy;
      let t = len2 > 0 ? ((x - ax) * vx + (y - ay) * vy) / len2 : 0;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const dx = x - (ax + vx * t), dy = y - (ay + vy * t);
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2 && Math.sqrt(d2) < r) return true;
    }
    return false;
  }
  if (w.kind === 'circle') {
    const need = w.r + r;
    if (need <= 0) return false;
    const dx = x - w.x, dy = y - w.y;
    const d2 = dx * dx + dy * dy;
    return d2 <= need * need && Math.sqrt(d2) - w.r < r;
  }
  if (w.kind === 'seg') {
    const halfW = w.w * 0.5;
    const need = halfW + r;
    if (need <= 0) return false;
    const d2 = distToSeg2(x, y, w.x1, w.y1, w.x2, w.y2);
    return d2 <= need * need && Math.sqrt(d2) - halfW < r;
  }
  if (r <= 0) return false;
  const d2 = rectDist2(x, y, w);
  return d2 <= r * r && Math.sqrt(d2) < r;
}

function segWallBlocked(x0, y0, x1, y1, r, minX, minY, maxX, maxY, m) {
  if (m.x1 < minX || m.x0 > maxX || m.y1 < minY || m.y0 > maxY) return false;
  const w = m.w;
  if (w.kind === 'poly') {
    if (r <= 0) return false;
    const pts = w.pts;
    const n = pts ? pts.length : 0;
    if (n < 3) return false;
    if (x0 >= m.x0 && x0 <= m.x1 && y0 >= m.y0 && y0 <= m.y1 && pointInPoly(x0, y0, pts)) return true;
    if (x1 >= m.x0 && x1 <= m.x1 && y1 >= m.y0 && y1 <= m.y1 && pointInPoly(x1, y1, pts)) return true;
    const r2 = r * r;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = pts[j][0], ay = pts[j][1], bx = pts[i][0], by = pts[i][1];
      if ((ax < minX && bx < minX) || (ax > maxX && bx > maxX)
        || (ay < minY && by < minY) || (ay > maxY && by > maxY)) continue;
      const d2 = segSegDist2(x0, y0, x1, y1, ax, ay, bx, by);
      if (d2 === 0) return true;
      if (d2 <= r2 && Math.sqrt(d2) < r) return true;
    }
    return false;
  }
  if (w.kind === 'circle') {
    const need = w.r + r;
    if (need <= 0) return false;
    const d2 = distToSeg2(w.x, w.y, x0, y0, x1, y1);
    return d2 <= need * need && Math.sqrt(d2) - w.r < r;
  }
  if (w.kind === 'seg') {
    const halfW = w.w * 0.5;
    const need = halfW + r;
    if (need <= 0) return false;
    const d2 = segSegDist2(x0, y0, x1, y1, w.x1, w.y1, w.x2, w.y2);
    return d2 <= need * need && Math.sqrt(d2) - halfW < r;
  }
  if (r <= 0) return false;
  if (segHitsRect(x0, y0, x1, y1, w)) return true;
  const r2 = r * r;
  const d0 = rectDist2(x0, y0, w);
  if (d0 <= r2 && Math.sqrt(d0) < r) return true;
  const d1 = rectDist2(x1, y1, w);
  if (d1 <= r2 && Math.sqrt(d1) < r) return true;
  const rx0 = w.x, ry0 = w.y, rx1 = w.x + w.w, ry1 = w.y + w.h;
  let dc = distToSeg2(rx0, ry0, x0, y0, x1, y1);
  if (dc <= r2 && Math.sqrt(dc) < r) return true;
  dc = distToSeg2(rx1, ry0, x0, y0, x1, y1);
  if (dc <= r2 && Math.sqrt(dc) < r) return true;
  dc = distToSeg2(rx0, ry1, x0, y0, x1, y1);
  if (dc <= r2 && Math.sqrt(dc) < r) return true;
  dc = distToSeg2(rx1, ry1, x0, y0, x1, y1);
  return dc <= r2 && Math.sqrt(dc) < r;
}

function wallDistMeta(px, py, m) {
  const w = m.w;
  if (w.kind === 'poly') {
    const pts = w.pts;
    if (!pts || pts.length < 3) return 1e9;
    const d = Math.sqrt(polyEdgeDist2(px, py, pts));
    if (px >= m.x0 && px <= m.x1 && py >= m.y0 && py <= m.y1 && pointInPoly(px, py, pts)) return -d;
    return d;
  }
  if (w.kind === 'circle') {
    const dx = px - w.x, dy = py - w.y;
    return Math.sqrt(dx * dx + dy * dy) - w.r;
  }
  if (w.kind === 'seg') return Math.sqrt(distToSeg2(px, py, w.x1, w.y1, w.x2, w.y2)) - w.w / 2;
  return rectDist(px, py, w);
}

/**
 * A nav instance over `walls` on a `w` × `h` floor: the full query + pathfinding API, plus
 * setDynamic(id, wall | null) for walls that come and go (doors) and `walls` (the current list).
 */
export function createNav({ walls = [], w: width = MAP_W, h: height = MAP_H } = {}) {
  const GW = Math.ceil(width / NAV_CELL);
  const GH = Math.ceil(height / NAV_CELL);
  const N = GW * GH;
  const BGW = Math.max(1, Math.ceil(width / BUCKET_CELL));
  const BGH = Math.max(1, Math.ceil(height / BUCKET_CELL));
  const base = walls.slice();
  const dyn = new Map();           // id → wall (doors)
  let WALLS_ = base;
  let wallMeta = [];
  let buckets = new Array(BGW * BGH);
  let seen = new Uint32Array(0);
  let seenStamp = 0;
  let cand = new Int32Array(0);

  function nextStamp() {
    seenStamp = (seenStamp + 1) >>> 0;
    if (seenStamp === 0) {
      seen.fill(0);
      seenStamp = 1;
    }
    return seenStamp;
  }

  function rebuildWalls() {
    const n = WALLS_.length;
    wallMeta = new Array(n);
    const totalBuckets = BGW * BGH;
    const tmp = new Array(totalBuckets);
    for (let i = 0; i < n; i++) {
      const w = WALLS_[i];
      const [x0, y0, x1, y1] = wallBounds(w);
      wallMeta[i] = { w, x0, y0, x1, y1 };
      const bx0 = Math.max(0, Math.min(BGW - 1, Math.floor(x0 / BUCKET_CELL)));
      const bx1 = Math.max(0, Math.min(BGW - 1, Math.floor(x1 / BUCKET_CELL)));
      const by0 = Math.max(0, Math.min(BGH - 1, Math.floor(y0 / BUCKET_CELL)));
      const by1 = Math.max(0, Math.min(BGH - 1, Math.floor(y1 / BUCKET_CELL)));
      for (let by = by0; by <= by1; by++) {
        const row = by * BGW;
        for (let bx = bx0; bx <= bx1; bx++) {
          const bi = row + bx;
          let arr = tmp[bi];
          if (!arr) tmp[bi] = arr = [];
          arr.push(i);
        }
      }
    }
    for (let bi = 0; bi < totalBuckets; bi++) {
      buckets[bi] = tmp[bi] ? Int32Array.from(tmp[bi]) : null;
    }
    if (seen.length < n) {
      seen = new Uint32Array(n);
      seenStamp = 0;
    }
    if (cand.length < n) cand = new Int32Array(n);
  }
  rebuildWalls();

  // ── public queries ──
  function isBlocked(x, y, r = 0) {
    if (!fin2(x, y)) return false;
    const rad = r > 0 ? r : 0;
    const bx0 = Math.max(0, Math.min(BGW - 1, Math.floor((x - rad) / BUCKET_CELL)));
    const bx1 = Math.max(0, Math.min(BGW - 1, Math.floor((x + rad) / BUCKET_CELL)));
    const by0 = Math.max(0, Math.min(BGH - 1, Math.floor((y - rad) / BUCKET_CELL)));
    const by1 = Math.max(0, Math.min(BGH - 1, Math.floor((y + rad) / BUCKET_CELL)));
    if (bx0 === bx1 && by0 === by1) {
      const bucket = buckets[by0 * BGW + bx0];
      if (!bucket) return false;
      for (let k = 0; k < bucket.length; k++) {
        if (pointWallBlocked(x, y, r, rad, wallMeta[bucket[k]])) return true;
      }
      return false;
    }
    const st = nextStamp();
    for (let by = by0; by <= by1; by++) {
      const row = by * BGW;
      for (let bx = bx0; bx <= bx1; bx++) {
        const bucket = buckets[row + bx];
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) {
          const idx = bucket[k];
          if (seen[idx] === st) continue;
          seen[idx] = st;
          if (pointWallBlocked(x, y, r, rad, wallMeta[idx])) return true;
        }
      }
    }
    return false;
  }

  /** Resolve overlap: push the circle out of every wall it overlaps (a few passes for corners). */
  function pushOut(x, y, r = 0) {
    if (!fin2(x, y)) return { x, y };
    const rad = r > 0 ? r : 0;
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      const bx0 = Math.max(0, Math.min(BGW - 1, Math.floor((x - rad) / BUCKET_CELL)));
      const bx1 = Math.max(0, Math.min(BGW - 1, Math.floor((x + rad) / BUCKET_CELL)));
      const by0 = Math.max(0, Math.min(BGH - 1, Math.floor((y - rad) / BUCKET_CELL)));
      const by1 = Math.max(0, Math.min(BGH - 1, Math.floor((y + rad) / BUCKET_CELL)));
      let candLen = 0;
      if (bx0 === bx1 && by0 === by1) {
        const bucket = buckets[by0 * BGW + bx0];
        if (!bucket) break;
        for (let k = 0; k < bucket.length; k++) cand[candLen++] = bucket[k];
      } else {
        const st = nextStamp();
        for (let by = by0; by <= by1; by++) {
          const row = by * BGW;
          for (let bx = bx0; bx <= bx1; bx++) {
            const bucket = buckets[row + bx];
            if (!bucket) continue;
            for (let k = 0; k < bucket.length; k++) {
              const idx = bucket[k];
              if (seen[idx] === st) continue;
              seen[idx] = st;
              cand[candLen++] = idx;
            }
          }
        }
        if (candLen === 0) break;
        for (let a = 1; a < candLen; a++) {
          const v = cand[a];
          let b = a - 1;
          while (b >= 0 && cand[b] > v) { cand[b + 1] = cand[b]; b--; }
          cand[b + 1] = v;
        }
      }
      for (let k = 0; k < candLen; k++) {
        const m = wallMeta[cand[k]];
        if (x + rad < m.x0 || x - rad > m.x1 || y + rad < m.y0 || y - rad > m.y1) continue;
        const w = m.w;
        if (w.kind === 'circle') {
          const dx = x - w.x, dy = y - w.y;
          const need = w.r + r;
          const d2 = dx * dx + dy * dy;
          if (need <= 0 || d2 > need * need) continue;
          const d = Math.sqrt(d2);
          if (d >= need) continue;
          if (d < 0.01) { x = w.x + need + EPS; }
          else { x = w.x + (dx / d) * (need + EPS); y = w.y + (dy / d) * (need + EPS); }
          moved = true;
        } else if (w.kind === 'seg') {
          // Closest point on the wall's center line; push out to half-thickness + r.
          const vx = w.x2 - w.x1, vy = w.y2 - w.y1, l2 = vx * vx + vy * vy || 1;
          let t = ((x - w.x1) * vx + (y - w.y1) * vy) / l2;
          if (t < 0) t = 0; else if (t > 1) t = 1;
          const cx = w.x1 + vx * t, cy = w.y1 + vy * t;
          const dx = x - cx, dy = y - cy;
          const need = w.w / 2 + r;
          const d2 = dx * dx + dy * dy;
          if (need <= 0 || d2 > need * need) continue;
          const d = Math.sqrt(d2);
          if (d >= need) continue;
          if (d > 0.01) { x = cx + (dx / d) * (need + EPS); y = cy + (dy / d) * (need + EPS); }
          else { const l = Math.sqrt(l2); x = cx - (vy / l) * (need + EPS); y = cy + (vx / l) * (need + EPS); }
          moved = true;
        } else if (w.kind === 'poly') {
          const inBox = x >= m.x0 && x <= m.x1 && y >= m.y0 && y <= m.y1;
          const inside = inBox && pointInPoly(x, y, w.pts);
          if (!inside && r <= 0) continue;
          const e = polyEdgeDistInto(x, y, w.pts, _edgeOut);
          const d = e.d, cx = e.cx, cy = e.cy, nx = e.nx, ny = e.ny;
          if (inside) {
            const dx = cx - x, dy = cy - y, l = Math.sqrt(dx * dx + dy * dy);
            if (l > 0.01) {
              x = cx + (dx / l) * (r + EPS); y = cy + (dy / l) * (r + EPS);
            } else {
              const sign = pointInPoly(cx + nx, cy + ny, w.pts) ? -1 : 1;
              x = cx + nx * sign * (r + EPS); y = cy + ny * sign * (r + EPS);
            }
            moved = true;
          } else if (d < r) {
            if (d > 0.01) {
              const dx = x - cx, dy = y - cy;
              x = cx + (dx / d) * (r + EPS); y = cy + (dy / d) * (r + EPS);
            } else {
              const sign = pointInPoly(cx + nx, cy + ny, w.pts) ? -1 : 1;
              x = cx + nx * sign * (r + EPS); y = cy + ny * sign * (r + EPS);
            }
            moved = true;
          }
        } else {
          if (r <= 0) continue;
          const cx = Math.max(w.x, Math.min(x, w.x + w.w));
          const cy = Math.max(w.y, Math.min(y, w.y + w.h));
          const dx = x - cx, dy = y - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 > r * r) continue;
          const d = Math.sqrt(d2);
          if (d >= r) continue;
          if (d > 0.01) {
            x = cx + (dx / d) * (r + EPS); y = cy + (dy / d) * (r + EPS);
          } else {
            // Center inside the rect: exit through the nearest side.
            const dL = x - w.x, dR = w.x + w.w - x, dT = y - w.y, dB = w.y + w.h - y;
            if (dL <= dR && dL <= dT && dL <= dB) x = w.x - r - EPS;
            else if (dR <= dT && dR <= dB) x = w.x + w.w + r + EPS;
            else if (dT <= dB) y = w.y - r - EPS;
            else y = w.y + w.h + r + EPS;
          }
          moved = true;
        }
      }
      if (!moved) break;
    }
    return { x, y };
  }

  function segmentClear(x0, y0, x1, y1, r = 0) {
    if (!fin4(x0, y0, x1, y1)) return false;
    const minX = (x0 < x1 ? x0 : x1) - r, maxX = (x0 > x1 ? x0 : x1) + r;
    const minY = (y0 < y1 ? y0 : y1) - r, maxY = (y0 > y1 ? y0 : y1) + r;
    const rad = r > 0 ? r : 0;
    const bx0 = Math.max(0, Math.min(BGW - 1, Math.floor(((x0 < x1 ? x0 : x1) - rad) / BUCKET_CELL)));
    const bx1 = Math.max(0, Math.min(BGW - 1, Math.floor(((x0 > x1 ? x0 : x1) + rad) / BUCKET_CELL)));
    const by0 = Math.max(0, Math.min(BGH - 1, Math.floor(((y0 < y1 ? y0 : y1) - rad) / BUCKET_CELL)));
    const by1 = Math.max(0, Math.min(BGH - 1, Math.floor(((y0 > y1 ? y0 : y1) + rad) / BUCKET_CELL)));
    const cells = (bx1 - bx0 + 1) * (by1 - by0 + 1);
    if (cells === 1) {
      const bucket = buckets[by0 * BGW + bx0];
      if (!bucket) return true;
      for (let k = 0; k < bucket.length; k++) {
        if (segWallBlocked(x0, y0, x1, y1, r, minX, minY, maxX, maxY, wallMeta[bucket[k]])) return false;
      }
      return true;
    }
    if (cells <= 20) {
      const st = nextStamp();
      for (let by = by0; by <= by1; by++) {
        const row = by * BGW;
        for (let bx = bx0; bx <= bx1; bx++) {
          const bucket = buckets[row + bx];
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const idx = bucket[k];
            if (seen[idx] === st) continue;
            seen[idx] = st;
            if (segWallBlocked(x0, y0, x1, y1, r, minX, minY, maxX, maxY, wallMeta[idx])) return false;
          }
        }
      }
      return true;
    }
    for (let i = 0; i < wallMeta.length; i++) {
      if (segWallBlocked(x0, y0, x1, y1, r, minX, minY, maxX, maxY, wallMeta[i])) return false;
    }
    return true;
  }

  function clipMarch(x0, y0, x1, y1, r) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.max(1, Math.ceil(len / 4));
    let loT = 0, hiT = 1, hit = false;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (isBlocked(x0 + dx * t, y0 + dy * t, r)) { hiT = t; hit = true; break; }
      loT = t;
    }
    if (!hit) return { x: x1, y: y1, hit: false };
    for (let k = 0; k < 5; k++) {
      const mid = (loT + hiT) * 0.5;
      if (isBlocked(x0 + dx * mid, y0 + dy * mid, r)) hiT = mid;
      else loT = mid;
    }
    return { x: x0 + dx * loT, y: y0 + dy * loT, hit: true };
  }

  /** Farthest point from (x0,y0) toward (x1,y1) a circle of radius r reaches before a wall. */
  function clipMove(x0, y0, x1, y1, r = 0) {
    if (!fin2(x0, y0)) return { x: x0, y: y0, hit: false };
    if (!fin2(x1, y1)) return { x: x0, y: y0, hit: false };
    if (isBlocked(x0, y0, r)) { const p = pushOut(x0, y0, r); x0 = p.x; y0 = p.y; }
    if (segmentClear(x0, y0, x1, y1, r)) return { x: x1, y: y1, hit: false };
    return clipMarch(x0, y0, x1, y1, r);
  }

  /** Outward unit normal at point (px, py) from the closest wall surface. */
  function wallNormalAt(px, py) {
    let bestW = null, bestD = Infinity;
    for (let i = 0; i < wallMeta.length; i++) {
      const m = wallMeta[i];
      if (bestD < Infinity) {
        const dx = px < m.x0 ? m.x0 - px : (px > m.x1 ? px - m.x1 : 0);
        const dy = py < m.y0 ? m.y0 - py : (py > m.y1 ? py - m.y1 : 0);
        if (bestD <= 0) {
          if (dx > 0 || dy > 0) continue;
        } else if (dx * dx + dy * dy >= bestD * bestD) {
          continue;
        }
      }
      const d = wallDistMeta(px, py, m);
      if (d < bestD) { bestD = d; bestW = m.w; }
    }
    if (!bestW) return { nx: 0, ny: 1 };
    if (bestW.kind === 'poly') {
      const e = polyEdgeDistInto(px, py, bestW.pts, _edgeOut);
      const d = e.d, cx = e.cx, cy = e.cy, nx = e.nx, ny = e.ny;
      if (d > 0.01 && !pointInPoly(px, py, bestW.pts)) {
        return { nx: (px - cx) / d, ny: (py - cy) / d };
      }
      const sign = pointInPoly(cx + nx, cy + ny, bestW.pts) ? -1 : 1;
      return { nx: nx * sign, ny: ny * sign };
    }
    if (bestW.kind === 'circle') {
      const dx = px - bestW.x, dy = py - bestW.y, l = Math.sqrt(dx * dx + dy * dy);
      return l > 0.01 ? { nx: dx / l, ny: dy / l } : { nx: 1, ny: 0 };
    }
    if (bestW.kind === 'seg') {
      const vx = bestW.x2 - bestW.x1, vy = bestW.y2 - bestW.y1, l2 = vx * vx + vy * vy || 1;
      let t = ((px - bestW.x1) * vx + (py - bestW.y1) * vy) / l2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const cx = bestW.x1 + vx * t, cy = bestW.y1 + vy * t;
      const dx = px - cx, dy = py - cy, l = Math.sqrt(dx * dx + dy * dy);
      if (l > 0.01) return { nx: dx / l, ny: dy / l };
      const len = Math.sqrt(l2);
      return { nx: -vy / len, ny: vx / len };
    }
    const cx = Math.max(bestW.x, Math.min(px, bestW.x + bestW.w));
    const cy = Math.max(bestW.y, Math.min(py, bestW.y + bestW.h));
    const dx = px - cx, dy = py - cy, l = Math.sqrt(dx * dx + dy * dy);
    return l > 0.01 ? { nx: dx / l, ny: dy / l } : { nx: 0, ny: 1 };
  }

  /** Continuous move-and-slide from (x0, y0) to (x1, y1) for radius r without tunneling through walls. */
  function moveSlide(x0, y0, x1, y1, r = 0) {
    if (!fin4(x0, y0, x1, y1)) return { x: x0, y: y0, hit: false };
    if (isBlocked(x0, y0, r)) {
      let p = pushOut(x0, y0, r);
      if (isBlocked(p.x, p.y, r)) p = nearestFree(x0, y0, r);
      x0 = p.x; y0 = p.y;
    }
    if (segmentClear(x0, y0, x1, y1, r)) return { x: x1, y: y1, hit: false };
    const origDx = x1 - x0, origDy = y1 - y0;
    let cx = x0, cy = y0, rx = origDx, ry = origDy, anyHit = false;
    for (let pass = 0; pass < 3; pass++) {
      if (rx * rx + ry * ry < 0.0625) break;
      const h = clipMarch(cx, cy, cx + rx, cy + ry, r);
      rx -= h.x - cx;
      ry -= h.y - cy;
      cx = h.x;
      cy = h.y;
      if (!h.hit) break;
      anyHit = true;
      const rLen2 = rx * rx + ry * ry;
      if (rLen2 < 0.0625) break;
      const rLen = Math.sqrt(rLen2);
      const { nx, ny } = wallNormalAt(cx + (rx / rLen) * 0.5, cy + (ry / rLen) * 0.5);
      const dot = rx * nx + ry * ny;
      if (dot < 0) {
        rx -= dot * nx;
        ry -= dot * ny;
      }
      if (rx * origDx + ry * origDy <= 0) break;
    }
    return { x: cx, y: cy, hit: anyHit };
  }

  /** Closest free position to (x, y) for a circle of radius r. */
  function nearestFree(x, y, r = 0) {
    if (!fin2(x, y)) return { x, y };
    if (!isBlocked(x, y, r)) return { x, y };
    const p = pushOut(x, y, r);
    if (!isBlocked(p.x, p.y, r)) return p;
    // Pushed into another wall (tight corner): ring search.
    for (let rad = 20; rad <= 900; rad += 20) {
      let best = null, bestD2 = Infinity;
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
        if (!isBlocked(px, py, r)) {
          const dx = px - x, dy = py - y, d2 = dx * dx + dy * dy;
          if (d2 < bestD2) { bestD2 = d2; best = { x: px, y: py }; }
        }
      }
      if (best) return best;
    }
    return { x, y };
  }

  /**
   * LoL-style blink landing: if (tx, ty) is free, return it; if it lands inside a thin wall,
   * march forward along (x0, y0) -> (tx, ty) up to `maxWall` px past (tx, ty) in 16px steps.
   * Crosses cleanly to the far side when total blocked span <= maxWall; else falls back to nearestFree.
   */
  function blinkLanding(x0, y0, tx, ty, r = 0, maxWall = 200) {
    if (!fin4(x0, y0, tx, ty)) return nearestFree(tx, ty, r);
    if (!isBlocked(tx, ty, r)) return { x: tx, y: ty };
    const dx = tx - x0, dy = ty - y0, dist = Math.sqrt(dx * dx + dy * dy);
    if (!(dist >= 1)) return nearestFree(tx, ty, r);
    const ux = dx / dist, uy = dy / dist;
    const step = 16;
    const pad = Math.max(r, 1);
    let backBlocked = 0;
    const maxBack = Math.min(dist, maxWall + step);
    for (let b = step; b <= maxBack; b += step) {
      if (!isBlocked(tx - ux * b, ty - uy * b, r)) break;
      backBlocked = b;
    }
    for (let f = step; f <= maxWall; f += step) {
      const px = tx + ux * f, py = ty + uy * f;
      if (px < pad || py < pad || px > width - pad || py > height - pad) break;
      if (!isBlocked(px, py, r)) {
        if (backBlocked + f <= maxWall) {
          const out = pushOut(px, py, r);
          return {
            x: Math.max(pad, Math.min(width - pad, out.x)),
            y: Math.max(pad, Math.min(height - pad, out.y)),
          };
        }
        break;
      }
    }
    return nearestFree(tx, ty, r);
  }

  // ── grid ──
  const grids = new Map(); // radius → Uint8Array (1 = blocked)
  function gridFor(r) {
    const key = Math.round(r);
    let g = grids.get(key);
    if (g) return g;
    const eff = key + gridMarginFor(key);
    g = new Uint8Array(N);
    for (let cy = 0; cy < GH; cy++) {
      for (let cx = 0; cx < GW; cx++) {
        const x = (cx + 0.5) * NAV_CELL, y = (cy + 0.5) * NAV_CELL;
        if (isBlocked(x, y, eff)) g[cy * GW + cx] = 1; // exact orthogonal chord clearance margin
      }
    }
    grids.set(key, g);
    return g;
  }
  const cellOf = (x, y) => {
    const cx = Math.max(0, Math.min(GW - 1, Math.floor(x / NAV_CELL)));
    const cy = Math.max(0, Math.min(GH - 1, Math.floor(y / NAV_CELL)));
    return cy * GW + cx;
  };
  const cellX = (i) => ((i % GW) + 0.5) * NAV_CELL;
  const cellY = (i) => (Math.floor(i / GW) + 0.5) * NAV_CELL;

  /** Nearest open cell to cell i (BFS, bounded). */
  function openCellNear(g, i) {
    if (!g[i]) return i;
    const visited = new Set([i]);
    let frontier = [i];
    for (let depth = 0; depth < OPEN_BFS_DEPTH && frontier.length; depth++) {
      const next = [];
      for (const c of frontier) {
        const cx = c % GW, cy = (c - cx) / GW;
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + ox, ny = cy + oy;
          if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
          const n = ny * GW + nx;
          if (visited.has(n)) continue;
          if (!g[n]) return n;
          visited.add(n); next.push(n);
        }
      }
      frontier = next;
    }
    return -1;
  }

  /** Open cell near (x, y) whose center is reachable in a straight line. */
  function visibleOpenCell(g, x, y, r) {
    const c0 = cellOf(x, y);
    const cx0 = c0 % GW, cy0 = (c0 - cx0) / GW;
    let best = -1, bestD2 = Infinity;
    for (let oy = -VIS_WINDOW; oy <= VIS_WINDOW; oy++) {
      const ny = cy0 + oy;
      if (ny < 0 || ny >= GH) continue;
      const row = ny * GW;
      const cy = (ny + 0.5) * NAV_CELL;
      const dy = cy - y;
      for (let ox = -VIS_WINDOW; ox <= VIS_WINDOW; ox++) {
        const nx = cx0 + ox;
        if (nx < 0 || nx >= GW) continue;
        const n = row + nx;
        if (g[n]) continue;
        const cx = (nx + 0.5) * NAV_CELL;
        const dx = cx - x;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2 && segmentClear(x, y, cx, cy, r)) { bestD2 = d2; best = n; }
      }
    }
    return best;
  }

  // A* scratch buffers (reused; JS is single-threaded).
  const gScore = new Float32Array(N);
  const came = new Int32Array(N);
  const stamp = new Uint32Array(N);
  const closed = new Uint32Array(N);
  let gen = 0;
  const heapF = [];
  const heapC = [];
  let heapLen = 0;
  function hpush(f, c) {
    let i = heapLen++;
    heapF[i] = f;
    heapC[i] = c;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= heapF[i]) break;
      const tf = heapF[p]; heapF[p] = heapF[i]; heapF[i] = tf;
      const tc = heapC[p]; heapC[p] = heapC[i]; heapC[i] = tc;
      i = p;
    }
  }
  function hpop() {
    const topC = heapC[0];
    heapLen--;
    if (heapLen > 0) {
      heapF[0] = heapF[heapLen];
      heapC[0] = heapC[heapLen];
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < heapLen && heapF[l] < heapF[m]) m = l;
        if (r < heapLen && heapF[r] < heapF[m]) m = r;
        if (m === i) break;
        const tf = heapF[m]; heapF[m] = heapF[i]; heapF[i] = tf;
        const tc = heapC[m]; heapC[m] = heapC[i]; heapC[i] = tc;
        i = m;
      }
    }
    return topC;
  }

  /**
   * Waypoints from (x0,y0) to (x1,y1) for a circle of radius r, excluding the
   * start. Goal inside a wall → goes to nearestFree(goal). Never returns [] for
   * a distinct goal (falls back to a straight line if the grid has no route).
   */
  function findPath(x0, y0, x1, y1, r = 30) {
    if (!fin4(x0, y0, x1, y1)) return [];
    const goal = nearestFree(x1, y1, r);
    if (segmentClear(x0, y0, goal.x, goal.y, r)) return [goal];
    const g = gridFor(r);
    const s = visibleOpenCell(g, x0, y0, r);
    const t = visibleOpenCell(g, goal.x, goal.y, r);
    if (s < 0 || t < 0) { const c = clipMove(x0, y0, goal.x, goal.y, r); return [{ x: c.x, y: c.y }]; }
    gen++;
    heapLen = 0;
    const tx = t % GW, ty = (t - tx) / GW;
    const h = (c) => {
      const cx = c % GW;
      const dx = Math.abs(cx - tx), dy = Math.abs((c - cx) / GW - ty);
      return (dx + dy) + (SQ2 - 2) * (dx < dy ? dx : dy);
    };
    stamp[s] = gen; gScore[s] = 0; came[s] = -1;
    hpush(h(s), s);
    let found = false, iter = 0;
    while (heapLen > 0 && iter++ < N) {
      const c = hpop();
      if (closed[c] === gen) continue;
      closed[c] = gen;
      if (c === t) { found = true; break; }
      const cx = c % GW, cy = (c - cx) / GW;
      for (let ni = 0; ni < 8; ni++) {
        const d = NEI[ni];
        const ox = d[0], oy = d[1];
        const nx = cx + ox, ny = cy + oy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const n = ny * GW + nx;
        if (g[n] || closed[n] === gen) continue;
        if (ox && oy && (g[cy * GW + nx] || g[ny * GW + cx])) continue; // no corner cutting
        const ng = gScore[c] + d[2];
        if (stamp[n] === gen && ng >= gScore[n]) continue;
        stamp[n] = gen; gScore[n] = ng; came[n] = c;
        hpush(ng + h(n), n);
      }
    }
    if (!found) { const c = clipMove(x0, y0, goal.x, goal.y, r); return [{ x: c.x, y: c.y }]; }
    const cells = [];
    for (let c = t; c !== -1; c = came[c]) cells.push(c);
    cells.reverse();
    // Points: cell centers (the start cell is visible from the start) then the
    // exact goal (visible from the goal cell); smooth by line of sight.
    const pts = cells.map((c) => ({ x: cellX(c), y: cellY(c) }));
    pts.push(goal);
    const out = [];
    let ax = x0, ay = y0;
    for (let k = 0; k < pts.length; k++) {
      if (k > 0 && !segmentClear(ax, ay, pts[k].x, pts[k].y, r)) {
        const p = pts[k - 1];
        out.push(p); ax = p.x; ay = p.y;
      }
    }
    out.push(goal);
    return out;
  }

  /** Add (wall) or remove (null) the dynamic wall `id`; cached grids are patched around it. */
  function setDynamic(id, wall) {
    const old = dyn.get(id) || null;
    if (!wall && !old) return false;
    if (wall) dyn.set(id, wall); else dyn.delete(id);
    WALLS_ = dyn.size ? [...base, ...dyn.values()] : base;
    rebuildWalls();
    for (const [key, g] of grids) {
      const eff = key + gridMarginFor(key);
      const pad = eff + NAV_CELL;
      for (const ww of [old, wall]) {
        if (!ww) continue;
        const [x0, y0, x1, y1] = wallBounds(ww);
        const cx0 = Math.max(0, Math.floor((x0 - pad) / NAV_CELL)), cx1 = Math.min(GW - 1, Math.floor((x1 + pad) / NAV_CELL));
        const cy0 = Math.max(0, Math.floor((y0 - pad) / NAV_CELL)), cy1 = Math.min(GH - 1, Math.floor((y1 + pad) / NAV_CELL));
        for (let cy = cy0; cy <= cy1; cy++) {
          for (let cx = cx0; cx <= cx1; cx++) {
            g[cy * GW + cx] = isBlocked((cx + 0.5) * NAV_CELL, (cy + 0.5) * NAV_CELL, eff) ? 1 : 0;
          }
        }
      }
    }
    return true;
  }

  return {
    w: width, h: height,
    get walls() { return WALLS_; },
    isBlocked, pushOut, segmentClear, clipMove, moveSlide, nearestFree, blinkLanding, findPath, pathLength, setDynamic,
    hasDynamic: (id) => dyn.has(id),
  };
}

// ── the 5v5 map's instance (the original module API) ──
export const NAV_5V5 = createNav({ walls: WALLS, w: MAP_W, h: MAP_H });
export const isBlocked = NAV_5V5.isBlocked;
export const pushOut = NAV_5V5.pushOut;
export const segmentClear = NAV_5V5.segmentClear;
export const clipMove = NAV_5V5.clipMove;
export const moveSlide = NAV_5V5.moveSlide;
export const nearestFree = NAV_5V5.nearestFree;
export const blinkLanding = NAV_5V5.blinkLanding;
export const findPath = NAV_5V5.findPath;
