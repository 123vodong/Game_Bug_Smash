// server/game/moba/Mover.js — wall-aware movement for Team Mode (v2 "Walls").
//
// Everything that walks (champions, minions, monsters, pets) moves through
// Mover.move(): a straight line when it is clear, else a CACHED findPath()
// route (shared/moba/nav.js) that is only rebuilt when
//   · the goal moved more than REPATH_DIST from the goal the route was made for,
//   · progress stalled (sliding against a corner, pushed by separation …),
//   · the entity was teleported / displaced (callers set e.nav = null).
// Every step is resolved against the walls (pushOut), so even a stale route or
// a crowd push can never leave a unit inside furniture.
//
// Cost: no A* per entity per tick. A* runs only when the straight line is
// blocked; units (not champions) share a per-tick path budget and a per-unit
// cooldown, falling back to step + pushOut (slide) meanwhile.
import { isBlocked, pushOut, segmentClear, moveSlide, findPath, nearestFree, NAV_CELL } from '../../../shared/moba/nav.js';
import { MAP_W, MAP_H, CHAMP_RADIUS, clampToMap } from '../../../shared/moba/map.js';

export const REPATH_DIST = 150;   // goal moved this far → new route
const STALL_MS = 350;             // no STALL_PX progress for this long → re-route (2 x 350ms -> unstick)
const STALL_UNSTICK_COUNT = 2;
const STALL_PX = 10;
const LOOKAHEAD = 140;            // short clear-ahead probe while walking straight near walls
const UNIT_REPATH_MS = 400;       // per-unit A* cooldown (champions are exempt)
const UNIT_PATHS_PER_TICK = 6;
const CHAMP_REPATH_MS = 100;      // per-champion A* cooldown (order spam can't force A* every tick)    // shared A* budget for minions / monsters / pets

// ── "near a wall?" grid: lets every hot path skip wall math in open floor ──
const GW = Math.ceil(MAP_W / NAV_CELL);
const GH = Math.ceil(MAP_H / NAV_CELL);
const NEAR_MARGIN = LOOKAHEAD + 80 + NAV_CELL * 0.75; // probe + biggest radius + half cell diagonal
const NEAR = new Uint8Array(GW * GH);
for (let cy = 0; cy < GH; cy++) {
  for (let cx = 0; cx < GW; cx++) {
    const x = (cx + 0.5) * NAV_CELL, y = (cy + 0.5) * NAV_CELL;
    if (isBlocked(x, y, NEAR_MARGIN)) NEAR[cy * GW + cx] = 1;
  }
}
/** Is (x, y) within ~260 px of any wall? (O(1) lookup) */
export function nearWall(x, y) {
  const cx = Math.max(0, Math.min(GW - 1, Math.floor(x / NAV_CELL)));
  const cy = Math.max(0, Math.min(GH - 1, Math.floor(y / NAV_CELL)));
  return NEAR[cy * GW + cx] === 1;
}

/** Grid radius used for A*: small units path with the champion grid (safe + fewer grids). */
const pathRadius = (r) => (r <= CHAMP_RADIUS ? CHAMP_RADIUS : Math.ceil(r));

/** A free spot for a circle of radius r at/near (x, y), inside the map. */
export function freeSpot(x, y, r) {
  let p = clampToMap(x, y, Math.max(30, r));
  if (nearWall(p.x, p.y) && isBlocked(p.x, p.y, r)) p = nearestFree(p.x, p.y, r);
  return clampToMap(p.x, p.y, Math.max(30, r));
}

/** Push `e` out of any wall it overlaps (after a step / crowd push). */
export function resolveWalls(e) {
  if (!nearWall(e.x, e.y)) return false;
  const r = e.radius || 0;
  if (!isBlocked(e.x, e.y, r)) return false;
  let p = pushOut(e.x, e.y, r);
  if (isBlocked(p.x, p.y, r)) p = nearestFree(e.x, e.y, r);
  e.x = p.x; e.y = p.y;
  return true;
}

export class Mover {
  constructor() {
    this.budget = UNIT_PATHS_PER_TICK;
    this.stats = { paths: 0, unitPaths: 0, deferred: 0, unstick: 0 };
  }

  beginTick() { this.budget = UNIT_PATHS_PER_TICK; }

  /** (Re)build e.nav for goal (gx, gy). force = skip the straight-line shortcut. */
  _plan(e, gx, gy, now, force, stalls = 0) {
    const prev = e.nav;
    const r = e.radius || 0;
    let pts = null;
    if (force || !segmentClear(e.x, e.y, gx, gy, r)) {
      const champ = e.etype === 'champ';
      if (champ ? now >= (e.navPathAt || 0) : (this.budget > 0 && now >= (e.navPathAt || 0))) {
        if (!champ) { this.budget--; e.navPathAt = now + UNIT_REPATH_MS; this.stats.unitPaths++; }
        else e.navPathAt = now + CHAMP_REPATH_MS;
        this.stats.paths++;
        pts = findPath(e.x, e.y, gx, gy, pathRadius(r));
      } else {
        this.stats.deferred++;
      }
    }
    const keepAvoid = prev && (force || (prev.avoidUntil || 0) > now);
    e.nav = {
      gx, gy, pts, i: 0, px: e.x, py: e.y, pAt: now, planAt: now, stalls,
      retry: !pts && e.etype === 'champ' && !segmentClear(e.x, e.y, gx, gy, r),
      lastX: prev ? prev.lastX : e.x,
      lastY: prev ? prev.lastY : e.y,
      lastGoalUx: prev ? prev.lastGoalUx : 0,
      lastGoalUy: prev ? prev.lastGoalUy : 0,
      lastStep: prev ? prev.lastStep : 0,
      avoidSide: keepAvoid ? (prev.avoidSide || 0) : 0,
      avoidX: keepAvoid ? (prev.avoidX || 0) : 0,
      avoidY: keepAvoid ? (prev.avoidY || 0) : 0,
      avoidUntil: keepAvoid ? (prev.avoidUntil || 0) : 0,
    };
    return e.nav;
  }

  /** Pick a wall-clear tangent direction around a dynamic solid obstacle (barrier, barricade, arena). */
  _setAvoid(nav, e, nx, ny, gx, gy, r, now, durMs, flip = false) {
    const t1x = -ny, t1y = nx;
    const t2x = ny, t2y = -nx;
    const probe = 85;
    const c1 = segmentClear(e.x, e.y, e.x + t1x * probe, e.y + t1y * probe, r);
    const c2 = segmentClear(e.x, e.y, e.x + t2x * probe, e.y + t2y * probe, r);
    let side = nav.avoidSide || 0;
    if (flip && side) side = -side;
    if (c1 && !c2) side = 1;
    else if (c2 && !c1) side = -1;
    else if (!side) {
      const dot1 = t1x * (gx - e.x) + t1y * (gy - e.y);
      if (Math.abs(dot1) > 10) side = dot1 >= 0 ? 1 : -1;
      else side = (((Math.round(gx) + Math.round(gy)) & 1) ? 1 : -1);
    }
    nav.avoidSide = side;
    nav.avoidX = side > 0 ? t1x : t2x;
    nav.avoidY = side > 0 ? t1y : t2y;
    nav.avoidUntil = now + durMs;
  }

  /**
   * Move `e` toward (gx, gy) at `speed` px/s for `dt` ms around walls.
   * Returns true once it stands on the goal. Sets e.faceX/faceY.
   */
  move(e, gx, gy, speed, dt, now) {
    let nav = e.nav;
    if (!nav || ((nav.gx - gx) * (nav.gx - gx) + (nav.gy - gy) * (nav.gy - gy) > REPATH_DIST * REPATH_DIST)
      || (nav.retry && now >= (e.navPathAt || 0))) nav = this._plan(e, gx, gy, now, false);

    const r = e.radius || 0;
    const continuous = nav.movedAt != null && (now - nav.movedAt) <= 200;

    // Dynamic obstacle detection (barrier / barricade / arena push-back since our previous step).
    if (continuous && nav.lastStep > 1) {
      const px = e.x - nav.lastX;
      const py = e.y - nav.lastY;
      const pushD2 = px * px + py * py;
      const pushDot = px * nav.lastGoalUx + py * nav.lastGoalUy;
      const avoiding = now < (nav.avoidUntil || 0);
      if (avoiding) {
        if (pushD2 > 0.8 && pushDot < -0.5) {
          const pl = Math.sqrt(pushD2);
          this._setAvoid(nav, e, px / pl, py / pl, gx, gy, r, now, 280, false);
        } else if (pushD2 <= 0.8) {
          nav.avoidUntil = Math.min(nav.avoidUntil, now + 110);
        }
      } else if (pushD2 > 4 && pushDot < -1.5) {
        const pl = Math.sqrt(pushD2);
        this._setAvoid(nav, e, px / pl, py / pl, gx, gy, r, now, 420, false);
      }
    }

    // Stall detection: no progress for a while -> tangent sidestep around dynamic obstacles or fresh grid route;
    // repeated wall stalls -> hop to the nearest free spot (last resort). Time spent
    // NOT moving (attacking, stunned, ...) doesn't count as a stall.
    if (!continuous) { nav.px = e.x; nav.py = e.y; nav.pAt = now; }
    nav.movedAt = now;
    if ((e.x - nav.px) * (e.x - nav.px) + (e.y - nav.py) * (e.y - nav.py) > STALL_PX * STALL_PX) {
      nav.px = e.x; nav.py = e.y; nav.pAt = now; nav.stalls = 0;
    } else if (now - nav.pAt > STALL_MS) {
      const nearW = nearWall(e.x, e.y);
      const gdx = gx - e.x, gdy = gy - e.y, gd = Math.hypot(gdx, gdy) || 1;
      if (!nearW) {
        if (e.etype === 'champ') {
          this._setAvoid(nav, e, -gdx / gd, -gdy / gd, gx, gy, r, now, 500, true);
        }
        nav.px = e.x; nav.py = e.y; nav.pAt = now;
      } else {
        const stalls = nav.stalls + 1;
        let unstuck = false;
        if (stalls >= STALL_UNSTICK_COUNT) {
          const p = nearestFree(e.x, e.y, r + 6);
          if (Math.hypot(p.x - e.x, p.y - e.y) > 1) {
            e.x = p.x; e.y = p.y;
            this.stats.unstick++;
            unstuck = true;
          }
        }
        if (!unstuck && e.etype === 'champ' && (stalls >= 1 || now < (nav.avoidUntil || 0))) {
          this._setAvoid(nav, e, -gdx / gd, -gdy / gd, gx, gy, r, now, 420, true);
        }
        nav = this._plan(e, gx, gy, now, true, stalls >= STALL_UNSTICK_COUNT ? 0 : stalls);
      }
    }

    let step = speed * dt / 1000;
    if (!(step > 0)) {
      nav.lastX = e.x; nav.lastY = e.y; nav.lastStep = 0;
      return false;
    }
    const origStep = step;
    let lastGoalUx = nav.lastGoalUx, lastGoalUy = nav.lastGoalUy;

    // Active dynamic-obstacle tangent glide (steers smoothly along barrier/barricade until clear).
    if (now < (nav.avoidUntil || 0)) {
      const gdx = gx - e.x, gdy = gy - e.y, gd = Math.hypot(gdx, gdy);
      if (gd > 12) {
        lastGoalUx = gdx / gd; lastGoalUy = gdy / gd;
        let sx = nav.avoidX * 0.88 + lastGoalUx * 0.12;
        let sy = nav.avoidY * 0.88 + lastGoalUy * 0.12;
        const sl = Math.hypot(sx, sy) || 1;
        sx /= sl; sy /= sl;
        e.faceX = sx; e.faceY = sy;
        const tx = e.x + sx * step, ty = e.y + sy * step;
        const m = moveSlide(e.x, e.y, tx, ty, r);
        const moved = Math.hypot(m.x - e.x, m.y - e.y);
        e.x = m.x; e.y = m.y;
        resolveWalls(e);
        if (m.hit && moved < step * 0.4) {
          this._setAvoid(nav, e, -lastGoalUx, -lastGoalUy, gx, gy, r, now, 420, true);
        }
        nav.lastX = e.x; nav.lastY = e.y; nav.lastGoalUx = lastGoalUx; nav.lastGoalUy = lastGoalUy; nav.lastStep = origStep;
        return false;
      }
      nav.avoidUntil = 0;
    }

    for (let guard = 0; guard < 8 && step > 0; guard++) {
      const pts = nav.pts;
      const last = !pts || nav.i >= pts.length - 1;
      const goalBlocked = last && nearWall(gx, gy) && isBlocked(gx, gy, r);
      const goalFree = goalBlocked
        ? (pts && pts.length ? pts[pts.length - 1] : nearestFree(gx, gy, r))
        : null;
      // Intermediate waypoints are clear by construction; the last leg heads for
      // the CURRENT goal (or nearestFree/path end if the clicked point sits inside a wall).
      const tx = last ? (goalFree ? goalFree.x : gx) : pts[nav.i].x;
      const ty = last ? (goalFree ? goalFree.y : gy) : pts[nav.i].y;
      const dx = tx - e.x, dy = ty - e.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.5) {
        if (last) {
          if (!(nearWall(tx, ty) && isBlocked(tx, ty, r))) { e.x = tx; e.y = ty; }
          nav.lastX = e.x; nav.lastY = e.y; nav.lastStep = 0;
          return true;
        }
        nav.i++;
        continue;
      }
      const ux = dx / d, uy = dy / d;
      lastGoalUx = ux; lastGoalUy = uy;
      e.faceX = ux; e.faceY = uy;
      // Straight-line legs near furniture: probe a short way ahead; blocked -> route.
      if (last && now - nav.planAt > 150 && nearWall(e.x, e.y)) {
        const probe = Math.min(d, LOOKAHEAD);
        if (!segmentClear(e.x, e.y, e.x + ux * probe, e.y + uy * probe, r)) {
          nav = this._plan(e, gx, gy, now, true, nav.stalls);
          if (nav.pts) continue;
        }
      }
      if (step >= d) {
        let hit = false;
        if (r <= 0 || (r <= 120 && d < 120 && !nearWall(e.x, e.y) && !nearWall(tx, ty))) {
          e.x = tx; e.y = ty;
        } else {
          const m = moveSlide(e.x, e.y, tx, ty, r);
          e.x = m.x; e.y = m.y; hit = m.hit;
        }
        step -= d;
        if (last) {
          resolveWalls(e);
          nav.lastX = e.x; nav.lastY = e.y; nav.lastGoalUx = lastGoalUx; nav.lastGoalUy = lastGoalUy; nav.lastStep = origStep;
          const rx = e.x - tx, ry = e.y - ty;
          const rem2 = rx * rx + ry * ry;
          if (hit && goalBlocked && rem2 < 16) return true;
          return rem2 < 1;
        }
        nav.i++;
        // Shortcut: the goal is in plain sight now -> drop the rest of the route.
        const gsx = goalFree ? goalFree.x : gx;
        const gsy = goalFree ? goalFree.y : gy;
        if (nav.i < pts.length - 1 && segmentClear(e.x, e.y, gsx, gsy, r)) { nav.pts = null; nav.i = 0; }
        continue;
      }
      const nx = e.x + ux * step, ny = e.y + uy * step;
      let hit = false;
      if (r <= 0 || (r <= 120 && step < 120 && !nearWall(e.x, e.y) && !nearWall(nx, ny))) {
        e.x = nx; e.y = ny;
      } else {
        const m = moveSlide(e.x, e.y, nx, ny, r);
        e.x = m.x; e.y = m.y; hit = m.hit;
      }
      step = 0;
      if (hit && last && goalBlocked) {
        const rx = e.x - tx, ry = e.y - ty;
        if (rx * rx + ry * ry < 16) {
          resolveWalls(e);
          nav.lastX = e.x; nav.lastY = e.y; nav.lastGoalUx = lastGoalUx; nav.lastGoalUy = lastGoalUy; nav.lastStep = origStep;
          return true;
        }
      }
    }
    resolveWalls(e);
    nav.lastX = e.x; nav.lastY = e.y; nav.lastGoalUx = lastGoalUx; nav.lastGoalUy = lastGoalUy; nav.lastStep = origStep;
    return false;
  }
}
