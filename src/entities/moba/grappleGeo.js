// Cabler grapple geometry (spec batch 3 section 1.2, anchor mode): shared by the aim preview and OfflineSim.
// Mirrors server/game/moba/Grapple.js (_ray / _land) so the preview matches the real anchor and landing.
// nav = shared/moba/nav.js instance. Returns { hit, ax, ay, lx, ly, crossed }.
import { CHAMP_RADIUS, EPIC_SPOTS, clampToMap } from '../../../shared/moba/map.js';
import { CC_TUNING, KIT_TUNING } from '../../../shared/moba/champions.js';
import { pathLength } from '../../../shared/moba/nav.js';

/** extraSolid(x, y): barricades / barriers the hook may latch onto (the duel ring is never one). */
export function grappleRay(nav, x, y, ux, uy, g, extraSolid = null) {
  const step = KIT_TUNING.GRAPPLE_STEP_PX;
  const solid = (px, py) => nav.isBlocked(px, py, CHAMP_RADIUS) || (extraSolid ? extraSolid(px, py) : false);
  const miss = { hit: false, ax: x + ux * g.range, ay: y + uy * g.range, lx: x, ly: y, crossed: false };
  let lx = x, ly = y, A = null;
  for (let i = 1, n = Math.ceil(g.range / step); i <= n && !A; i++) {
    const px = x + ux * Math.min(g.range, i * step), py = y + uy * Math.min(g.range, i * step), c = clampToMap(px, py, 30);
    if (c.x !== px || c.y !== py) return miss; // map bounds are not anchors
    if (solid(px, py)) {
      for (const e of Object.values(EPIC_SPOTS)) if (Math.hypot(px - e.x, py - e.y) < KIT_TUNING.GRAPPLE_NO_ANCHOR_PX) return miss;
      A = { x: lx, y: ly };
    } else { lx = px; ly = py; }
  }
  if (!A) return miss;
  let thick = 0;
  for (let s = step; s <= g.crossMax; s += step) if (!solid(A.x + ux * s, A.y + uy * s)) { thick = s; break; }
  const stay = { hit: true, ax: A.x, ay: A.y, lx: A.x, ly: A.y, crossed: false };
  if (!thick) return stay;
  const want = Math.min(thick + g.overshoot, g.crossMax);
  for (const s of [want, thick]) {
    const cx = A.x + ux * s, cy = A.y + uy * s, f = nearestFree2(nav, cx, cy);
    if (Math.hypot(f.x - cx, f.y - cy) > CC_TUNING.PHASE_LAND_SEARCH_PX || solid(f.x, f.y) || !reachable(nav, f, x, y)) continue;
    return { hit: true, ax: A.x, ay: A.y, lx: f.x, ly: f.y, crossed: true };
  }
  return stay;
}
const nearestFree2 = (nav, x, y) => nav.nearestFree(x, y, CHAMP_RADIUS);
/** The landing must connect to the start on the nav graph (no unreachable pockets). */
function reachable(nav, f, sx, sy) {
  const pts = nav.findPath(f.x, f.y, sx, sy, CHAMP_RADIUS), last = pts[pts.length - 1];
  return !!last && Math.hypot(last.x - sx, last.y - sy) < 8 && pathLength(f.x, f.y, pts) <= KIT_TUNING.GRAPPLE_REACH_PATH_PX;
}
