// server/game/moba/Grapple.js — Cabler terrain hook and swing. Spec: docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md section 1.2.
// Author: Duke Nguyen
//
// `anchor` mode (Q): raycast to the first wall, barricade or barrier, swing to it and across (crossMax), chain up to 3 shots by recast.
// `champ` mode (R): hook an enemy champion and travel to it through thin terrain, then damage and stun.
// While swinging the caster is locked out of walking and basic attacks (Roster3.locked); skills still cast.
import { CC_TUNING, KIT_TUNING } from '../../../shared/moba/champions.js';
import { CHAMP_RADIUS, EPIC_SPOTS, clampToMap } from '../../../shared/moba/map.js';
import { findPath, isBlocked, nearestFree, pathLength } from '../../../shared/moba/nav.js';
import { aimDir } from './SkillEngine.js';

const round = (v) => Math.round(v);
const STOP_SHORT = 95; // `champ` mode: the caster ends this far from the target's center

export class Grapple {
  constructor(room) { this.room = room; }

  /** First cast of a grapple skill (TYPE_HANDLERS.grapple). */
  cast(ch, slot, spec, aim, now) {
    const g = spec.grapple, room = this.room;
    if (ch._grapple || now < ch.rootedUntil) return false;
    if (g.mode === 'champ') return this._champ(ch, slot, spec, g, aim, now);
    const ok = this._anchor(ch, slot, spec, g, aim, now, 1);
    if (!ok) { // fizzle: nothing is spent (the room restores mana and cooldown), the short miss cooldown is applied right after
      room._later(0, () => { ch.cd[slot] = Math.max(ch.cd[slot] || 0, now + g.missCdMs); });
      return false;
    }
    if (g.chain) ch._grChain = { slot, left: g.chain.max - 1, until: now + g.chain.windowMs };
    return true;
  }

  /** Second and third press of the chain (SkillEngine.recast mode 'grapple'): costs mana x manaMul, no cooldown. */
  recast(ch, slot, spec, aim, now) {
    const g = spec.grapple, c = ch._grChain;
    if (!c || c.slot !== slot || c.left <= 0 || now > c.until || ch._grapple || now < ch.rootedUntil) return false;
    const cost = spec.mana * g.chain.manaMul;
    if (ch.mana < cost) return false;
    if (!this._anchor(ch, slot, spec, g, aim, now, g.chain.max - c.left + 1)) return false;
    ch.mana -= cost;
    c.left--;
    if (c.left > 0) { c.until = now + g.chain.windowMs; ch._recast[slot] = { until: c.until, x0: ch.x, y0: ch.y }; }
    return true;
  }

  _blocked(x, y) {
    if (isBlocked(x, y, CHAMP_RADIUS)) return true;
    for (const ob of this.room.objects.list.values()) { // the duel ring is never an anchor and never an obstacle for the ray
      if (ob.kind === 'barricade' && Math.hypot(x - ob.x, y - ob.y) < ob.r + CHAMP_RADIUS * 0.8) return true;
      if (ob.kind === 'barrier' && distSeg(x, y, ob) < ob.thick / 2 + CHAMP_RADIUS * 0.8) return true;
    }
    return false;
  }

  /** Last free sample before the first solid along the aim, or null (no solid in range, map edge, Epic pit). */
  _ray(x, y, dx, dy, range) {
    const step = KIT_TUNING.GRAPPLE_STEP_PX, n = Math.ceil(range / step);
    let lx = x, ly = y;
    for (let i = 1; i <= n; i++) {
      const px = x + dx * Math.min(range, i * step), py = y + dy * Math.min(range, i * step);
      const c = clampToMap(px, py, 30);
      if (c.x !== px || c.y !== py) return null; // map bounds are not anchors
      if (this._blocked(px, py)) {
        for (const e of Object.values(EPIC_SPOTS)) if (Math.hypot(px - e.x, py - e.y) < KIT_TUNING.GRAPPLE_NO_ANCHOR_PX) return null;
        return { x: lx, y: ly };
      }
      lx = px; ly = py;
    }
    return null;
  }

  /** Landing past anchor A: overshoot beyond the thickness crossed (capped by crossMax), free and reachable; else stay at A. */
  _land(A, dx, dy, g, sx, sy) {
    const step = KIT_TUNING.GRAPPLE_STEP_PX;
    let thick = 0;
    for (let s = step; s <= g.crossMax; s += step) {
      if (!this._blocked(A.x + dx * s, A.y + dy * s)) { thick = s; break; }
    }
    if (!thick) return { x: A.x, y: A.y, crossed: false };
    const want = Math.min(thick + g.overshoot, g.crossMax);
    for (const s of [want, thick]) {
      const cx = A.x + dx * s, cy = A.y + dy * s;
      const f = nearestFree(cx, cy, CHAMP_RADIUS);
      if (Math.hypot(f.x - cx, f.y - cy) > CC_TUNING.PHASE_LAND_SEARCH_PX || this._blocked(f.x, f.y) || !this._reachable(f, sx, sy)) continue;
      return { x: f.x, y: f.y, crossed: true };
    }
    return { x: A.x, y: A.y, crossed: false };
  }

  /** Landing must connect to the start on the nav graph (no unreachable pockets). */
  _reachable(f, sx, sy) {
    const pts = findPath(f.x, f.y, sx, sy, CHAMP_RADIUS);
    const last = pts[pts.length - 1];
    return !!last && Math.hypot(last.x - sx, last.y - sy) < 8 && pathLength(f.x, f.y, pts) <= KIT_TUNING.GRAPPLE_REACH_PATH_PX;
  }

  _anchor(ch, slot, spec, g, aim, now, n) {
    const room = this.room;
    const { dx, dy } = aimDir(ch, aim.x, aim.y);
    const A = this._ray(ch.x, ch.y, dx, dy, g.range);
    if (!A) {
      const e = clampToMap(ch.x + dx * g.range, ch.y + dy * g.range, 0);
      room._fx({ k: 'grappleMiss', sid: ch.id, x: round(e.x), y: round(e.y) });
      return false;
    }
    const L = this._land(A, dx, dy, g, ch.x, ch.y);
    const speed = g.swingSpeed * Math.pow(g.chain?.swingMul || 1, n - 1);
    const len = Math.hypot(A.x - ch.x, A.y - ch.y) + Math.hypot(L.x - A.x, L.y - A.y);
    this._begin(ch, slot, spec, g, { mode: 'anchor', pts: [{ x: ch.x, y: ch.y }, A, L], speed, n, crossed: L.crossed, hitSpec: { dmg: spec.dmg, color: spec.color, _slot: slot } }, A, L, len, now);
    ch.faceX = dx; ch.faceY = dy;
    if (L.crossed) room.kits.feed('grapple', { a: ch.name });
    return true;
  }

  _champ(ch, slot, spec, g, aim, now) {
    const room = this.room;
    const t = room._skillTarget(ch, aim, true, g.range);
    if (!t || t.etype !== 'champ') return false;
    const d = Math.hypot(t.x - ch.x, t.y - ch.y) || 1;
    const ux = (t.x - ch.x) / d, uy = (t.y - ch.y) / d;
    const stop = Math.max(0, d - STOP_SHORT);
    const ph = room.skills._phase(ch.x, ch.y, ch.x + ux * stop, ch.y + uy * stop, g.crossMax);
    const dest = { x: ph.x, y: ph.y };
    this._begin(ch, slot, spec, g, { mode: 'champ', pts: [{ x: ch.x, y: ch.y }, dest], speed: g.swingSpeed, n: 1, crossed: ph.crossed, tid: t.id, amount: room.skills.amount(ch, spec.dmg, slot) },
      { x: t.x, y: t.y }, dest, Math.hypot(dest.x - ch.x, dest.y - ch.y), now, t.id);
    ch.faceX = ux; ch.faceY = uy;
    return true;
  }

  _begin(ch, slot, spec, g, st, A, L, len, now, tid) {
    const hookMs = (Math.hypot(A.x - ch.x, A.y - ch.y) / (g.hookSpeed || 2400)) * 1000;
    ch._grapple = { ...st, slot, spec, g, seg: 0, hookUntil: now + hookMs, hit: new Set(), amount: st.amount ?? this.room.skills.amount(ch, spec.dmg, slot) };
    ch.order = null; ch.atkTarget = '';
    this.room._cancelRecall(ch);
    this.room._fx({
      k: 'grapple', sid: ch.id, slot, mode: st.mode, x0: round(ch.x), y0: round(ch.y), ax: round(A.x), ay: round(A.y), x1: round(L.x), y1: round(L.y),
      swingMs: round((len / st.speed) * 1000), n: st.n, ...(tid ? { tid } : {}), ...(st.crossed ? { phase: 1 } : {}), color: spec.color,
    });
  }

  tick(now, dt) {
    for (const ch of this.room.champs.values()) if (ch._grapple) this._step(ch, ch._grapple, now, dt);
  }

  _step(ch, s, now, dt) {
    const room = this.room;
    if (!room._isAlive(ch)) { ch._grapple = null; return; }
    if (room.cc.stunLike(ch, now) || ch.knock) return this.end(ch, 'cc');
    const tgt = s.tid ? room.champs.get(s.tid) : null;
    if (s.tid && (!tgt || !room._isAlive(tgt) || (tgt._untargetUntil || 0) > now || (tgt._stasisUntil || 0) > now)) return this.end(ch, 'cancel');
    if (now < s.hookUntil) return;
    const px = ch.x, py = ch.y;
    let move = (s.speed * dt) / 1000, x = px, y = py;
    while (move > 0 && s.seg < s.pts.length - 1) {
      const to = s.pts[s.seg + 1], d = Math.hypot(to.x - x, to.y - y);
      if (d <= move) { x = to.x; y = to.y; move -= d; s.seg++; } else { x += ((to.x - x) / d) * move; y += ((to.y - y) / d) * move; move = 0; }
    }
    const ring = room.arena.clip(px, py, x, y, CHAMP_RADIUS); // the duel ring stops the swing
    if (ring.hit) { x = ring.x; y = ring.y; s.seg = s.pts.length - 1; }
    ch.x = x; ch.y = y; ch.nav = null;
    if (s.mode === 'anchor' && (x !== px || y !== py)) {
      for (const h of room.skills._alongSegment(ch.team, px, py, x, y, s.g.hitRadius, false)) {
        if (s.hit.has(h.e.id)) continue;
        s.hit.add(h.e.id);
        room.skills._applyHit(ch, h.e, s.hitSpec, s.amount, now, x, y);
      }
    }
    if (s.seg < s.pts.length - 1) return;
    if (s.mode === 'champ' && tgt) room.skills._applyHit(ch, tgt, s.spec, s.amount, now, ch.x, ch.y); // a spell shield blocks the hit, never the travel
    this.end(ch, 'done');
    if (s.mode === 'anchor') room.roster3.onLand(ch, now);
  }

  end(ch, why) {
    const s = ch._grapple;
    if (!s) return;
    ch._grapple = null;
    if (isBlocked(ch.x, ch.y, CHAMP_RADIUS)) { const f = nearestFree(ch.x, ch.y, CHAMP_RADIUS); ch.x = f.x; ch.y = f.y; }
    ch.nav = null;
    this.room._fx({ k: 'grappleEnd', sid: ch.id, why });
  }

  reset(ch) {
    if (ch._grapple) { ch._grapple = null; this.room._fx({ k: 'grappleEnd', sid: ch.id, why: 'cancel' }); }
    ch._grChain = null;
  }
}

function distSeg(x, y, ob) {
  const sx = ob.x2 - ob.x, sy = ob.y2 - ob.y, l2 = sx * sx + sy * sy;
  const k = l2 > 0 ? Math.max(0, Math.min(1, ((x - ob.x) * sx + (y - ob.y) * sy) / l2)) : 0;
  return Math.hypot(x - (ob.x + sx * k), y - (ob.y + sy * k));
}
