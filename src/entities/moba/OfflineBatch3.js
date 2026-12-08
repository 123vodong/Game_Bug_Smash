// OfflineBatch3: OfflineSim rules for batch 3 (EM arena, Cabler grapple, Viral ricochet, Clip atkStep, Ticket object + useObj, Aide attach).
// Spec: docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md section 1. Emits the same fx fields as the server.
// Offline movement is instant (like offline dashes), so grapple / pull teleport and emit the fx with the same swingMs / ms.
import * as R from '../../../shared/moba/rules.js';
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { CHAMP_RADIUS, distToSeg } from '../../../shared/moba/map.js';
import { grappleRay } from './grappleGeo.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rd = Math.round;
const HOP_MUL_CAP = 2.5;

export class B3Sim {
  constructor(sim) { this.sim = sim; this.arenas = []; this.useAt = {}; }

  reset(c) {
    c._arena = null; c._rico = null; c._grapple = null; c._attach = null; c._tkUse = null; c._tkPull = null; c._b3Lock = 0; c._stepAt = 0; c._b3mvAt = 0;
    this.arenas = this.arenas.filter((a) => a.owner !== c.id);
  }
  /** Skill cooldown length in ms for the cast in progress (same formula the generic cast used). */
  _cdMs(c, sk, slot) { return R.skillCooldownMs(sk.cd, c._haste || 0, c.ranks?.[slot] || 1); }
  _refund(ctx) { const { c, key } = ctx, sk = ctx.getSk(); c[key] = 0; c.mana = Math.min(c.maxMana, c.mana + sk.mana); }

  // ───────────────────────── EM: arena ─────────────────────────
  arena(ctx) {
    const { c, m, t, slot, fx, key } = ctx, sk = ctx.getSk(), sim = this.sim, ar = sk.arena;
    let e = m.id ? sim._ent(m.id) : null;
    const ok = (x) => !!x && x.champ && sim._alive(x) && sim._isTargetable(x) && x.team !== c.team && !sim._hiddenFrom(x, c.team) && dist(c, x) <= sk.range + 80;
    if (!ok(e)) { e = null; let bd = Infinity; sim.state.champions.forEach((x) => { const d = Math.hypot(x.x - ctx.aimX, x.y - ctx.aimY); if (ok(x) && d < bd && d < 200) { bd = d; e = x; } }); }
    if (!e) { this._refund(ctx); return; }
    if ((e._spellShieldUntil || 0) > t) { e._spellShieldUntil = 0; fx({ k: 'hit', id: e.id, color: 0xffffff }); return; } // blocked: fizzles, mana stays spent
    const cdMs = this._cdMs(c, sk, slot);
    if (c._arena) this.endArena(c, 'time');
    const cx = (c.x + e.x) / 2, cy = (c.y + e.y) / 2, oid = `ob_${++sim._uid}`, tid = e.id;
    fx({ k: 'arena', oid, sid: c.id, tid, x: rd(cx), y: rd(cy), r: ar.r, thick: ar.thick, delay: ar.delay, ms: ar.ms, color: sk.color });
    const dmg = ctx.amt(ar.pulse.dmg);
    sim._timers.push([t + ar.delay, () => {
      const tt = sim.t;
      const valid = sim._alive(c) && sim._alive(e) && sim._isTargetable(e) && dist(e, { x: cx, y: cy }) <= ar.r - 30 && dist(c, { x: cx, y: cy }) <= ar.r - 30;
      if (!valid) { sim.emit('fx', { k: 'arenaEnd', oid, why: 'whiff' }); if (sim._alive(c)) c[key] = tt + cdMs * (ar.whiffCdPct ?? 0.5); return; }
      const A = { oid, owner: c.id, tid, slot, cx, cy, r: ar.r, thick: ar.thick, until: tt + ar.ms, nextPulse: tt + ar.pulse.tickMs, pulse: ar.pulse, dmg, buff: ar.selfBuff, breakHpPct: ar.breakHpPct };
      c._arena = A; this.arenas.push(A);
      this.pushOut(A);
      sim._recalc(c, false);
    }]);
  }
  endArena(c, why) {
    const A = c._arena;
    if (!A) return;
    c._arena = null; this.arenas = this.arenas.filter((x) => x !== A);
    this.sim.emit('fx', { k: 'arenaEnd', oid: A.oid, why });
    this.sim._recalc(c, false);
  }
  /** At formation: everyone but EM and the target is pushed out along the normal. */
  pushOut(A) {
    const sim = this.sim, out = A.r + A.thick / 2;
    const push = (e, r) => {
      if (e.id === A.owner || e.id === A.tid) return;
      const dx = e.x - A.cx, dy = e.y - A.cy, d = Math.hypot(dx, dy) || 1, need = out + r;
      if (d >= need) return;
      const q = sim.nav.nearestFree(A.cx + (dx / d) * (need + 1), A.cy + (dy / d) * (need + 1), r);
      e.x = q.x; e.y = q.y;
      if (e.champ) { e._order = null; e._nav = null; }
    };
    sim.state.champions.forEach((e) => { if (!e.dead) push(e, CHAMP_RADIUS); });
    sim.state.units.forEach((e) => { if (e.alive && e.kind !== 'obj' && e.kind !== 'pet' && e.kind !== 'ward' && e.kind !== 'dummy' && !R.EPICS[e.kind]) push(e, 22); });
  }
  _arenaTick(c, t) {
    const A = c._arena, sim = this.sim;
    if (!A) return;
    const e = sim.state.champions.get(A.tid);
    let why = '';
    if (c.dead) why = 'em_dead'; else if (!e || e.dead) why = 'target_dead';
    else if (c.hp < c.maxHp * A.breakHpPct) why = 'low_hp';
    else if (e._untargetUntil > t || (e._stasisUntil || 0) > t) why = 'untarget';
    else if (dist(c, { x: A.cx, y: A.cy }) > A.r + A.thick || dist(e, { x: A.cx, y: A.cy }) > A.r + A.thick) why = 'teleport';
    else if (t >= A.until) why = 'time';
    if (why) { this.endArena(c, why); return; }
    const inner = A.r - A.thick / 2 - CHAMP_RADIUS;
    for (const u of [c, e]) { // clamp the two duelists inside
      const dx = u.x - A.cx, dy = u.y - A.cy, d = Math.hypot(dx, dy);
      if (d > inner) { const q = sim.nav.nearestFree(A.cx + (dx / d) * inner, A.cy + (dy / d) * inner, CHAMP_RADIUS); u.x = q.x; u.y = q.y; }
    }
    this.pushOut(A);
    while (t >= A.nextPulse) {
      A.nextPulse += A.pulse.tickMs;
      sim._damage(e, A.dmg, c, false, false, 'magic', { kind: 'skill', slot: A.slot || 'r' });
      sim.emit('fx', { k: 'arenaPulse', oid: A.oid, tid: A.tid });
    }
  }
  /** Circle variant of _clipObjs: dashes, blinks, knockbacks and pulls stop at the ring. Returns the clipped end or null. */
  clipArena(x0, y0, x1, y1, r) {
    if (!this.arenas.length) return null;
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 1) return null;
    for (const A of this.arenas) {
      const C = { x: A.cx, y: A.cy }, inside = dist({ x: x0, y: y0 }, C) < A.r, bound = inside ? A.r - A.thick / 2 - r : A.r + A.thick / 2 + r;
      const bad = (x, y) => (inside ? dist({ x, y }, C) > bound : dist({ x, y }, C) < bound);
      if (!bad(x1, y1)) continue;
      let lx = x0, ly = y0;
      for (let s = 10; ; s += 10) {
        const k = Math.min(1, s / len), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
        if (bad(x, y)) return { x: lx, y: ly };
        lx = x; ly = y;
        if (k >= 1) break;
      }
    }
    return null;
  }
  /** Active duel stat bonus + slot buff adPct (Clip R), applied by OfflineSim._recalc. */
  recalc(c) {
    const t = this.sim.t, def = CHAMPIONS[c.champ];
    let adPct = 0;
    for (const [tag, until] of Object.entries(c._buffs || {})) if (until > t) adPct += (c._bx?.[tag] || def.skills[tag]?.buff)?.adPct || 0;
    const A = c._arena, b = A && A.buff;
    if (b) { adPct += b.adPct || 0; c.armor += b.armor || 0; c.mr += b.mr || 0; c.ms = Math.round(c.ms * (1 + (b.msPct || 0))); }
    if (adPct) c.ad = Math.round(c.ad * (1 + adPct));
  }

  // ───────────────────────── Cabler: grapple ─────────────────────────
  grapple(ctx) {
    const { c, t, slot, fx, key } = ctx, sk = ctx.getSk(), sim = this.sim, g = sk.grapple, n = ctx.m._shot || 1;
    const x0 = c.x, y0 = c.y;
    if (g.mode === 'champ') {
      const e = ctx.m.id ? sim._ent(ctx.m.id) : null;
      if (!e || !e.champ || !sim._alive(e) || !sim._isTargetable(e) || e.team === c.team || sim._hiddenFrom(e, c.team) || dist(c, e) > g.range + 80) { this._refund(ctx); return; }
      const d = dist(c, e) || 1, ux = (e.x - x0) / d, uy = (e.y - y0) / d, stopD = Math.max(0, d - 95);
      let lx = x0, ly = y0, run = 0, runStart = null;
      for (let s = 20; s <= stopD; s += 20) { // terrain is ignored up to crossMax of solid
        const px = x0 + ux * s, py = y0 + uy * s;
        if (sim.nav.isBlocked(px, py, 0)) { run += 20; runStart = runStart || { x: lx, y: ly }; if (run > g.crossMax) { lx = runStart.x; ly = runStart.y; break; } } else { run = 0; runStart = null; lx = px; ly = py; }
      }
      let L = sim.nav.isBlocked(lx, ly, CHAMP_RADIUS) ? sim.nav.nearestFree(lx, ly, CHAMP_RADIUS) : { x: lx, y: ly };
      const co = this.clipArena(x0, y0, L.x, L.y, CHAMP_RADIUS); if (co) L = co;
      const swingMs = Math.round((dist({ x: x0, y: y0 }, L) / g.swingSpeed) * 1000);
      c.x = L.x; c.y = L.y; c._order = null; c._nav = null;
      fx({ k: 'grapple', sid: c.id, slot, mode: 'champ', x0: rd(x0), y0: rd(y0), ax: rd(e.x), ay: rd(e.y), x1: rd(c.x), y1: rd(c.y), swingMs, n: 1, tid: e.id, color: sk.color });
      sim._timers.push([t + swingMs, () => { fx({ k: 'grappleEnd', sid: c.id, why: 'done' }); }]);
      ctx.hit(e, 0, { x: c.x, y: c.y }); // damage + stun (spell shield blocks the hit, the travel already happened)
      return;
    }
    const a = Math.atan2(ctx.aimY - y0, ctx.aimX - x0), ux = Math.cos(a), uy = Math.sin(a);
    const solidObj = (px, py) => sim._objs.some((o) => (o.kind === 'barricade' && Math.hypot(px - o.x, py - o.y) <= o.r) || (o.kind === 'barrier' && distToSeg(px, py, o.x, o.y, o.x2, o.y2) <= o.thick / 2));
    const ray = grappleRay(sim.nav, x0, y0, ux, uy, g, solidObj);
    const rc = c._recast && c._recast[slot];
    if (!ray.hit) { // fizzle: refund the mana, short cooldown, no chain
      c.mana = Math.min(c.maxMana, c.mana + sk.mana * (g.missMana ?? 1)); c[key] = t + (g.missCdMs || 2000); if (c._recast) c._recast[slot] = null; c._grapple = null;
      fx({ k: 'grappleMiss', sid: c.id, x: rd(ray.ax), y: rd(ray.ay) });
      return;
    }
    let L = { x: ray.lx, y: ray.ly };
    const co = this.clipArena(x0, y0, L.x, L.y, CHAMP_RADIUS); if (co) L = co;
    const path = dist({ x: x0, y: y0 }, { x: ray.ax, y: ray.ay }) + dist({ x: ray.ax, y: ray.ay }, L);
    const swingMs = Math.round((path / (g.swingSpeed * Math.pow(g.chain?.swingMul || 1, n - 1))) * 1000);
    fx({ k: 'grapple', sid: c.id, slot, mode: 'anchor', x0: rd(x0), y0: rd(y0), ax: rd(ray.ax), ay: rd(ray.ay), x1: rd(L.x), y1: rd(L.y), swingMs, n, color: sk.color });
    const near = ctx.enemies((e) => Math.min(distToSeg(e.x, e.y, x0, y0, ray.ax, ray.ay), distToSeg(e.x, e.y, ray.ax, ray.ay, L.x, L.y)) <= g.hitRadius + sim._radius(e));
    c.x = L.x; c.y = L.y; c._order = null; c._nav = null;
    for (const e of near) ctx.hit(e, 0, { x: c.x, y: c.y });
    if (rc) rc.n = n; // chain bookkeeping (kit:grapple:<shots left>)
    c._grapple = { until: rc ? rc.until : t + (g.chain?.windowMs || 3000), n, max: g.chain?.max || 1 };
    sim._timers.push([t + swingMs, () => { fx({ k: 'grappleEnd', sid: c.id, why: 'done' }); }]);
  }
  /** Recast press inside the chain window: same swing again, recast mana, no cooldown (the window keeps its first-cast end). */
  grappleChain(c, m, sk, slot, rc) {
    const sim = this.sim, t = sim.t, g = sk.grapple, n = (c._grapple?.n || 1) + 1, cost = sk.mana * (g.chain?.manaMul ?? 1);
    if (n > (g.chain?.max || 1) || c.mana < cost || sim._noCast(c, t)) { c._recast[slot] = rc; return; }
    c._recast[slot] = rc;
    c.mana -= cost; c.action = slot; c.action_seq++; sim._cancelRecall(c);
    const key = `cd${slot.toUpperCase()}`, cd = c[key];
    this._chainCast(c, { ...m, _shot: n }, sk, slot, key);
    c[key] = cd;
    if (n >= (g.chain?.max || 1)) c._recast[slot] = null;
  }
  _chainCast(c, m, sk, slot, key) {
    // A minimal ctx: damage and fx only (enemies / hit are rebuilt from the sim's public helpers).
    const sim = this.sim, t = sim.t, def = CHAMPIONS[c.champ];
    const amt = (spec) => R.scaledAmount(spec, c.level, c.ad, c.ap, c.maxHp);
    const enemies = (pred) => { const out = []; const add = (e) => { if (sim._alive(e) && e.team !== c.team && e.kind !== 'tower' && e.kind !== 'core' && e.kind !== 'pet' && pred(e)) out.push(e); }; sim.state.units.forEach(add); sim.state.champions.forEach(add); return out; };
    const hit = (e) => { if (!sim._alive(e)) return; if (e.champ && (e._spellShieldUntil || 0) > sim.t) { e._spellShieldUntil = 0; return; } sim._damage(e, amt(sk.dmg), c, false, false, 'physical', { kind: 'skill', slot }); sim.emit('fx', { k: 'hit', id: e.id, color: sk.color }); };
    this.grapple({ c, m, t, slot, key, fx: (p) => sim.emit('fx', p), getSk: () => sk, enemies, hit, aimX: Number.isFinite(m.x) ? m.x : c.x + 100, aimY: Number.isFinite(m.y) ? m.y : c.y, amt }, def);
  }

  // ───────────────────────── Viral: ricochet ─────────────────────────
  ricochet(ctx, e1) {
    const { c, t, slot, key, fx } = ctx, sk = ctx.getSk(), sim = this.sim, rc = sk.ricochet, cdMs = this._cdMs(c, sk, slot);
    if ((e1._spellShieldUntil || 0) > t) {
      e1._spellShieldUntil = 0;
      fx({ k: 'hit', id: e1.id, color: 0xffffff });
      fx({ k: 'ricochetEnd', sid: c.id, why: 'blocked' });
      c[key] = t + cdMs * 0.4;
      return;
    }
    c._b3Lock = t + rc.maxMs; c._untargetUntil = t + rc.maxMs; c._order = null; c._nav = null;
    c[key] = t + 1e9; // the cooldown starts when the chain ends
    fx({ k: 'ricochet', sid: c.id, ms: rc.maxMs, color: sk.color });
    sim.emit('fx', { k: 'untarget', id: c.id, ms: rc.maxMs, x: rd(c.x), y: rd(c.y) });
    c._rico = { rc, sk, slot, key, cdMs, hit: ctx.hit, end: t + rc.maxMs, n: 0, landed: 0, cur: e1, from: { x: c.x, y: c.y }, at: t + rc.firstDelayMs, counts: { [e1.id]: 1 }, blocked: false };
    fx({ k: 'ricochetHop', sid: c.id, n: 1, x0: rd(c.x), y0: rd(c.y), x1: rd(e1.x), y1: rd(e1.y), tid: e1.id, ms: rc.firstDelayMs, color: sk.color });
  }
  _ricoTick(c, t) {
    const S = c._rico, sim = this.sim;
    if (!S) return;
    if (c.dead) { this._ricoEnd(c, 'dead'); return; }
    if (t >= S.end) { this._ricoEnd(c, 'done'); return; }
    if (t < S.at) return;
    const e = S.cur, rc = S.rc;
    S.n++;
    S.blocked = false;
    if (sim._alive(e) && sim._isTargetable(e) && (e._stasisUntil || 0) <= t) {
      if ((e._spellShieldUntil || 0) > t) S.blocked = true; // the shield eats the hop (hit() consumes it and fires the ccBlock fx)
      else S.landed++;
      S.hit(e, 0, { x: e.x, y: e.y }, 1 + rc.ramp * (S.n - 1));
    } else S.blocked = true;
    if (S.n >= rc.hops) { this._ricoEnd(c, 'done'); return; }
    const pos = sim._alive(e) ? { x: e.x, y: e.y } : S.from;
    let best = null;
    const prio = (x) => (x._marks?.trending && x._marks.trending.until > t ? 0 : 1);
    sim.state.champions.forEach((x) => {
      if (x.dead || x.team === c.team || !sim._isTargetable(x) || sim._hiddenFrom(x, c.team) || dist(x, pos) > rc.range || (S.counts[x.id] || 0) >= rc.rehitMax) return;
      if (!best || prio(x) < prio(best) || (prio(x) === prio(best) && x.hp / x.maxHp < best.hp / best.maxHp)) best = x;
    });
    if (!best) { this._ricoEnd(c, S.blocked ? 'blocked' : 'no_target'); return; }
    S.counts[best.id] = (S.counts[best.id] || 0) + 1;
    sim.emit('fx', { k: 'ricochetHop', sid: c.id, n: S.n + 1, x0: rd(pos.x), y0: rd(pos.y), x1: rd(best.x), y1: rd(best.y), tid: best.id, ms: rc.hopMs, color: S.sk.color });
    S.from = pos; S.cur = best; S.at = t + rc.hopMs;
  }
  _ricoEnd(c, why) {
    const S = c._rico, sim = this.sim, t = sim.t;
    if (!S) return;
    c._rico = null; c._b3Lock = 0; c._untargetUntil = 0;
    sim.emit('fx', { k: 'ricochetEnd', sid: c.id, why });
    if (!c.dead) {
      c[S.key] = t + (S.landed >= 2 ? S.cdMs : S.cdMs * 0.4);
      c.slowUntil = Math.max(c.slowUntil || 0, t + S.rc.postSlow.ms); c.slowPct = Math.max(c.slowPct || 0, Math.round(S.rc.postSlow.pct * 100));
    }
  }

  // ───────────────────────── Clip: atkStep ─────────────────────────
  onAttack(c) {
    const sim = this.sim, t = sim.t, st = CHAMPIONS[c.champ].kit?.atkStep;
    if (!st || t - (c._stepAt || -1e9) < st.minGapMs || t - (c._b3mvAt || -1e9) > st.needMoveMs) return;
    if (sim._hardCc(c, t) || c.rootedUntil > t || c._dispUntil > t || c._b3Lock > t || c.dead) return;
    let mul = 1;
    for (const [tag, until] of Object.entries(c._buffs || {})) if (until > t) mul *= (c._bx?.[tag] || CHAMPIONS[c.champ].skills[tag]?.buff)?.hopMul || 1;
    mul = Math.min(HOP_MUL_CAP, mul);
    const dx = c._mvx || 0, dy = c._mvy || 0, d = Math.hypot(dx, dy);
    if (d < 0.01) return;
    const x0 = c.x, y0 = c.y, want = { x: x0 + (dx / d) * st.px * mul, y: y0 + (dy / d) * st.px * mul };
    let p = sim.nav.clipMove(x0, y0, want.x, want.y, CHAMP_RADIUS);
    const co = sim._clipObjs(x0, y0, p.x, p.y, CHAMP_RADIUS); if (co.hit) p = { x: co.x, y: co.y };
    if (Math.hypot(p.x - x0, p.y - y0) < 1) return;
    c.x = p.x; c.y = p.y; c._stepAt = t; c._nav = null;
    sim.emit('fx', { k: 'step', sid: c.id, x0: rd(x0), y0: rd(y0), x1: rd(c.x), y1: rd(c.y), ms: st.ms });
  }

  // ───────────────────────── Ticket ─────────────────────────
  ticketPlace(ctx) {
    const { c, t, fx } = ctx, sk = ctx.getSk(), ob = sk.obj, sim = this.sim;
    const rec = sim._objAdd(c, { slot: ctx.slot, kind: 'ticket', color: sk.color, sk, ob, until: t + ob.ms, x: c.x, y: c.y, r: ob.r, armedAt: t + ob.armMs, uses: 0 }, ob.maxActive || 1);
    fx({ k: 'obj', oid: rec.oid, kind: 'ticket', sid: c.id, team: c.team, x: rd(rec.x), y: rd(rec.y), r: ob.r, ms: ob.ms, useRange: ob.useRange, color: sk.color });
  }
  /** OBJ tick: an enemy champion stepping on an armed ticket closes it. */
  ticketTick(o, t) {
    if (t < o.armedAt) return;
    const sim = this.sim;
    for (const e of sim._foesOf(o.team, (x) => x.champ && dist(x, o) <= o.r + CHAMP_RADIUS * 0.5)) {
      sim.emit('fx', { k: 'ticketUse', oid: o.oid, id: e.id, stage: 'closed', x0: rd(o.x), y0: rd(o.y), x1: rd(o.x), y1: rd(o.y), ms: 0 });
      sim._objRemove(o, false);
      return;
    }
  }
  useObj(me, m) {
    const sim = this.sim, t = sim.t, oid = typeof m?.oid === 'string' && /^ob_\d{1,9}$/.test(m.oid) ? m.oid : '';
    if (!oid || t - (this.useAt[me.id] || 0) < 200) return; // rate limit 5 per second
    this.useAt[me.id] = t;
    const o = sim._objs.find((x) => x.oid === oid && x.kind === 'ticket');
    if (!o || t < o.armedAt || t >= o.until || o.team !== me.team || me.dead || sim._hardCc(me, t) || me._tkUse || me._tkPull || me._b3Lock > t || dist(me, o) > o.ob.useRange) return;
    me._tkUse = { oid, until: t + o.ob.windupMs }; me._b3Lock = t + o.ob.windupMs; me._order = null; me._nav = null;
    sim._cancelRecall(me);
    sim.emit('fx', { k: 'ticketUse', oid, id: me.id, stage: 'wind', x0: rd(me.x), y0: rd(me.y), x1: rd(o.x), y1: rd(o.y), ms: o.ob.windupMs });
  }
  _ticketTick(c, t, dt) {
    const sim = this.sim, U = c._tkUse;
    if (U) {
      const o = sim._objs.find((x) => x.oid === U.oid);
      if (c.dead || sim._hardCc(c, t) || !o) { c._tkUse = null; c._b3Lock = 0; sim.emit('fx', { k: 'ticketUse', oid: U.oid, id: c.id, stage: 'cancel', x0: rd(c.x), y0: rd(c.y), x1: rd(c.x), y1: rd(c.y), ms: 0 }); }
      else if (t >= U.until) {
        c._tkUse = null; c._b3Lock = 0;
        o.uses++;
        const owner = sim.state.champions.get(o.owner), ob = o.ob, d = dist(c, o);
        c._tkPull = { x: o.x, y: o.y, speed: ob.pullSpeed, shield: ob.arriveShield, shieldMs: ob.arriveShieldMs, owner };
        sim.emit('fx', { k: 'ticketUse', oid: o.oid, id: c.id, stage: 'go', x0: rd(c.x), y0: rd(c.y), x1: rd(o.x), y1: rd(o.y), ms: Math.round((d / ob.pullSpeed) * 1000) });
        if (o.uses >= (ob.maxUses || 1)) sim._objRemove(o, false);
      }
      return;
    }
    const P = c._tkPull;
    if (!P) return;
    if (c.dead || c.airUntil > t || c.suppressUntil > t) { c._tkPull = null; return; }
    const d = Math.hypot(P.x - c.x, P.y - c.y), step = Math.min(d, P.speed * dt);
    let p = d < 1 ? { x: P.x, y: P.y } : sim.nav.clipMove(c.x, c.y, c.x + ((P.x - c.x) / d) * step, c.y + ((P.y - c.y) / d) * step, CHAMP_RADIUS);
    const co = sim._clipObjs(c.x, c.y, p.x, p.y, CHAMP_RADIUS); if (co.hit) p = { x: co.x, y: co.y };
    const moved = Math.hypot(p.x - c.x, p.y - c.y);
    c.x = p.x; c.y = p.y; c._order = null; c._nav = null;
    if (d <= step + 1 || moved < 1) { // arrived (or blocked by a wall / ring)
      if (d <= step + 1 && P.shield && P.owner) {
        sim._grantShield(c, Math.round(R.scaledAmount(P.shield, P.owner.level, P.owner.ad, P.owner.ap, P.owner.maxHp)), t + (P.shieldMs || 3000), P.owner, 'add');
      }
      c._tkPull = null;
    }
  }

  // ───────────────────────── Aide: attach ─────────────────────────
  attach(ctx) {
    const { c, t, slot, fx, key } = ctx, sk = ctx.getSk(), sim = this.sim, ab = sk.attach;
    const host = sim._allyFor(c, sk, ctx.m, false);
    const inRing = host && this.arenas.some((A) => dist(host, { x: A.cx, y: A.cy }) < A.r + A.thick / 2);
    if (!host || inRing) { this._refund(ctx); return; }
    if (c._attach) this.detach(c, 'recast');
    c._attach = { hostId: host.id, until: t + ab.ms, next: t + ab.tickMs, ab, slot, key, amount: ctx.amt(ab.heal) };
    c._untargetUntil = t + ab.ms; c._order = null; c._nav = null;
    this._slave(c, host);
    fx({ k: 'attach', sid: c.id, id: host.id, ms: ab.ms, color: sk.color });
    sim.emit('fx', { k: 'untarget', id: c.id, ms: ab.ms, x: rd(c.x), y: rd(c.y) });
  }
  _slave(c, host) {
    const A = c._attach, d = Math.hypot(host._mvx || 0, host._mvy || 0) || 1, off = A.ab.offset;
    const nav = this.sim.nav;
    const tx = host.x - ((host._mvx || (host.team === 'blue' ? 1 : -1)) / d) * off * 0.2;
    const ty = host.y - ((host._mvy || 0) / d) * off * 0.2;
    let p = nav.isBlocked(tx, ty, CHAMP_RADIUS) ? nav.clipMove(host.x, host.y, tx, ty, CHAMP_RADIUS) : { x: tx, y: ty };
    if (nav.isBlocked(p.x, p.y, CHAMP_RADIUS)) p = nav.nearestFree(p.x, p.y, CHAMP_RADIUS);
    c.x = p.x; c.y = p.y;
  }
  detach(c, why) {
    const A = c._attach, sim = this.sim, t = sim.t;
    if (!A) return;
    c._attach = null; c._untargetUntil = 0;
    const host = sim.state.champions.get(A.hostId), id = A.hostId;
    if (host) { const q = sim.nav.nearestFree(host.x + A.ab.offset, host.y, CHAMP_RADIUS); c.x = q.x; c.y = q.y; }
    if (why === 'host_cc') c[A.key] = Math.max(c[A.key] || 0, t + A.ab.lockMs);
    sim.emit('fx', { k: 'attachEnd', sid: c.id, id, why });
  }
  hosted(a) { for (const o of this.sim.state.champions.values()) if (o._attach && o._attach.hostId === a.id) return true; return false; }
  _attachTick(c, t) {
    const A = c._attach, sim = this.sim;
    if (!A) return;
    const host = sim.state.champions.get(A.hostId);
    if (c.dead) { c._attach = null; return; }
    if (!host || host.dead) { this.detach(c, 'host_dead'); return; }
    if (sim._hardCc(host, t)) { this.detach(c, 'host_cc'); return; }
    if (t >= A.until) { this.detach(c, 'time'); return; }
    this._slave(c, host); c._order = null; c._untargetUntil = Math.max(c._untargetUntil, A.until);
    while (t >= A.next) {
      A.next += A.ab.tickMs;
      sim._healChamp(host, A.amount, c, true);
      sim._setExt(host, `attach_${c.id}`, { msPct: A.ab.allyMsPct }, A.ab.tickMs + 150);
      sim.emit('fx', { k: 'heal', sid: c.id, slot: A.slot, x: rd(host.x), y: rd(host.y), r: 60, color: 0xb39ddb });
    }
  }

  /** A dead champion's batch 3 state ends with the matching fx (the normal tick does not run for the dead). */
  onDeath(c) {
    if (c._arena) this.endArena(c, 'em_dead');
    if (c._rico) this._ricoEnd(c, 'dead');
    if (c._attach) { const id = c._attach.hostId; c._attach = null; this.sim.emit('fx', { k: 'attachEnd', sid: c.id, id, why: 'aide_dead' }); }
    if (c._tkUse) { const oid = c._tkUse.oid; c._tkUse = null; this.sim.emit('fx', { k: 'ticketUse', oid, id: c.id, stage: 'cancel', x0: rd(c.x), y0: rd(c.y), x1: rd(c.x), y1: rd(c.y), ms: 0 }); }
    c._tkPull = null; c._b3Lock = 0; c._grapple = null;
  }

  // ───────────────────────── per tick / tags ─────────────────────────
  tick(c, t, dt) {
    if (Math.hypot((c._lx ?? c.x) - c.x, (c._ly ?? c.y) - c.y) > 0.5 && !c._attach) c._b3mvAt = t; // last time the champion actually moved (atkStep input)
    c._lx = c.x; c._ly = c.y;
    if (c._arena) this._arenaTick(c, t);
    if (c._rico) this._ricoTick(c, t);
    if (c._tkUse || c._tkPull) this._ticketTick(c, t, dt);
    if (c._attach) this._attachTick(c, t);
    if (c._grapple && t >= c._grapple.until) c._grapple = null;
  }
  tags(c, t) {
    const out = [], sim = this.sim;
    if (c._arena) out.push(`kit:arena:${c._arena.owner === c.id ? c._arena.tid : c._arena.owner}`);
    else for (const A of this.arenas) if (A.tid === c.id) out.push(`kit:arena:${A.owner}`);
    if (c._grapple && c._grapple.until > t && c._grapple.n < c._grapple.max) out.push(`kit:grapple:${c._grapple.max - c._grapple.n}`);
    if (c._rico) out.push('kit:ricochet:1');
    for (const [tag, until] of Object.entries(c._buffs || {})) { if (until > t && (c._bx?.[tag] || CHAMPIONS[c.champ].skills[tag]?.buff) && CHAMPIONS[c.champ].skills[tag]?.kitTag === 'live') { out.push('kit:live:1'); break; } }
    if (sim._objs.some((o) => o.owner === c.id && o.kind === 'ticket')) out.push('kit:ticket:1');
    if (c._attach) out.push(`kit:attach:${c._attach.hostId}`);
    for (const o of sim.state.champions.values()) if (o._attach && o._attach.hostId === c.id) out.push(`kit:hosted:${o.id}`);
    return out;
  }
}
