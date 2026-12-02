// server/game/moba/Arena.js — EM duel ring. Spec: docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md section 1.1.
// Author: Duke Nguyen
//
// The formed ring is an Objects entry of kind 'arena' (counts toward MAX_OBJECTS_PER_TEAM, solid for everyone but its two
// duelists): Objects.pushOut calls constrain(), Objects.clip calls clipSeg(), so dashes, blinks, knockbacks, pulls, charges
// and ticket pulls stop at the ring. Projectiles, areas, skills and basic attacks pass through.
import { KIT_TUNING } from '../../../shared/moba/champions.js';
import { CHAMP_RADIUS } from '../../../shared/moba/map.js';
import { isBlocked } from '../../../shared/moba/nav.js';
import { resolveWalls } from './Mover.js';

const round = (v) => Math.round(v);
const FIT = 0.8; // same body-fit factor as the other solid objects

export class Arena {
  constructor(room) {
    this.room = room;
    this.pending = []; // telegraphs waiting for their formation time
  }

  clear() { this.pending.length = 0; }

  /** `type:'arena'`: lock the center, show the telegraph; the ring forms `delay` ms later (see form). */
  cast(ch, slot, spec, aim, now) {
    const a = spec.arena, room = this.room;
    if (ch._arena || this.pending.some((p) => p.ch === ch)) return false; // one ring per caster
    const t = room._skillTarget(ch, aim, true, spec.range);
    if (!t || t.etype !== 'champ') return false;
    if ((t._spellShieldUntil || 0) > now) { // the shield eats the cast: mana stays spent, no ring
      t._spellShieldUntil = 0;
      room._fx({ k: 'hit', id: t.id, color: 0xffffff });
      return true;
    }
    const cx = (ch.x + t.x) / 2, cy = (ch.y + t.y) / 2;
    const oid = room.objects._newId();
    this.pending.push({ ch, tid: t.id, slot, spec, cx, cy, oid, at: now + a.delay, castAt: now });
    room._fx({ k: 'arena', oid, sid: ch.id, tid: t.id, x: round(cx), y: round(cy), r: a.r, thick: a.thick, delay: a.delay, ms: a.ms, color: spec.color });
    return true;
  }

  tick(now) {
    if (!this.pending.length) return;
    const due = this.pending.filter((p) => now >= p.at);
    if (!due.length) return;
    this.pending = this.pending.filter((p) => now < p.at);
    for (const p of due) this._form(p, now);
  }

  _form(p, now) {
    const room = this.room, a = p.spec.arena, ch = p.ch, t = room.champs.get(p.tid);
    const ok = room._isAlive(ch) && t && room._isAlive(t) && !((t._untargetUntil || 0) > now) && !((t._stasisUntil || 0) > now)
      && Math.hypot(ch.x - p.cx, ch.y - p.cy) <= a.r - 30 && Math.hypot(t.x - p.cx, t.y - p.cy) <= a.r - 30
      && !isBlocked(p.cx, p.cy, CHAMP_RADIUS); // a ring centered in terrain cannot form (ponytail: no radius shrink)
    if (!ok) {
      if (ch.cd) ch.cd[p.slot] = Math.max(now, p.castAt + (ch.cd[p.slot] - p.castAt) * a.whiffCdPct);
      room._fx({ k: 'arenaEnd', oid: p.oid, why: 'whiff' });
      return;
    }
    const obj = { kind: 'arena', r: a.r, ms: a.ms, maxActive: 1 };
    const objs = room.objects;
    objs._makeRoom(ch, p.slot, obj, now);
    const ob = objs._base(ch, p.slot, 'arena', { ...p.spec, obj }, p.cx, p.cy, now);
    ob.oid = p.oid; ob.thick = a.thick; ob.tid = t.id; ob.cfg = a; ob.tele = false;
    ob.nextPulse = now + a.pulse.tickMs;
    ob.pulseAmt = room.skills.amount(ch, a.pulse.dmg, p.slot);
    ob.onEnd = (o) => this._onEnd(o);
    objs._register(ob);
    ch._arena = { oid: ob.oid, cx: p.cx, cy: p.cy, r: a.r, until: ob.until, tid: t.id };
    t._arenaWith = ch.id;
    room._addBuff(ch, 'arena', a.selfBuff, ob.until, true);
    objs._pushAll(); // everyone else leaves the ring now
    room.kits.feed('arena', { a: ch.name, b: t.name });
  }

  /** Objects.tick cadence: break conditions, then the pulse. */
  tickObj(ob, now) {
    const room = this.room, ch = ob.owner, t = room.champs.get(ob.tid), a = ob.cfg;
    if (ob.tele) return this.end(ob, 'teleport');
    if (!room._isAlive(ch)) return this.end(ob, 'em_dead');
    if (!t || !room._isAlive(t)) return this.end(ob, 'target_dead');
    if (ch.hp < a.breakHpPct * ch.maxHp) return this.end(ob, 'low_hp');
    if ((t._untargetUntil || 0) > now || (t._stasisUntil || 0) > now) return this.end(ob, 'untarget');
    if (now >= ob.nextPulse) {
      ob.nextPulse += a.pulse.tickMs;
      room._dealDamage(ch, t, ob.pulseAmt, { kind: 'skill', dmgType: 'magic' });
      room._fx({ k: 'arenaPulse', oid: ob.oid, tid: t.id });
    }
  }

  end(ob, why) {
    ob.endWhy = why;
    this.room.objects._remove(ob, false);
  }

  _onEnd(ob) {
    const room = this.room, ch = ob.owner, t = room.champs.get(ob.tid);
    if (ch._arena && ch._arena.oid === ob.oid) ch._arena = null;
    if (t && t._arenaWith === ch.id) t._arenaWith = '';
    if (ch.buffs.some((b) => b.tag === 'arena')) {
      ch.buffs = ch.buffs.filter((b) => b.tag !== 'arena');
      room._recalc(ch, Date.now());
    }
    room._fx({ k: 'arenaEnd', oid: ob.oid, why: ob.endWhy || 'time' });
  }

  /** Objects.pushOut: duelists stay inside, everyone else stays outside. A duelist found far past the edge was teleported. */
  constrain(e, ob) {
    if (e._attach) return; // an attached Aide has no collision
    const rad = (e.radius || CHAMP_RADIUS) * FIT;
    let dx = e.x - ob.x, dy = e.y - ob.y;
    const d = Math.hypot(dx, dy);
    if (e.id === ob.ownerId || e.id === ob.tid) {
      const max = ob.r - ob.thick / 2 - rad;
      if (d <= max) return;
      if (d > max + KIT_TUNING.ARENA_PUSH_PX) { ob.tele = true; return; } // rewind pos, swap or portal: the ring breaks
      e.x = ob.x + (dx / d) * max; e.y = ob.y + (dy / d) * max;
    } else {
      const min = ob.r + ob.thick / 2 + rad;
      if (d >= min) return;
      if (d < 0.01) { dx = e.faceX || 1; dy = e.faceY || 0; }
      const l = Math.hypot(dx, dy) || 1;
      e.x = ob.x + (dx / l) * (min + 1); e.y = ob.y + (dy / l) * (min + 1);
    }
    resolveWalls(e);
  }

  /** Fraction (0..1) of the move (x0,y0)->(x1,y1) at which a circle `r` first hits the ring from its own side, else null. */
  clipSeg(ob, x0, y0, x1, y1, r) {
    const dx = x1 - x0, dy = y1 - y0, a = dx * dx + dy * dy;
    if (!(a > 0)) return null;
    const fx = x0 - ob.x, fy = y0 - ob.y, d0 = Math.hypot(fx, fy), rad = r * FIT;
    const inner = ob.r - ob.thick / 2 - rad, outer = ob.r + ob.thick / 2 + rad;
    if (d0 > inner && d0 < outer) return null; // started inside the wall band: pushOut sorts it out
    const R = d0 <= inner ? inner : outer;
    const b = 2 * (fx * dx + fy * dy), disc = b * b - 4 * a * (fx * fx + fy * fy - R * R);
    if (disc < 0) return null;
    const t = d0 <= inner ? (-b + Math.sqrt(disc)) / (2 * a) : (-b - Math.sqrt(disc)) / (2 * a);
    return t >= 0 && t <= 1 ? t : null;
  }

  /** Ring-only clip of a straight move: { x, y, hit } (used by moves that do not go through Objects.clip). */
  clip(x0, y0, x1, y1, r) {
    let best = 2;
    for (const ob of this.room.objects.list.values()) {
      if (ob.kind !== 'arena') continue;
      const t = this.clipSeg(ob, x0, y0, x1, y1, r);
      if (t !== null && t < best) best = t;
    }
    if (best > 1) return { x: x1, y: y1, hit: false };
    const len = Math.hypot(x1 - x0, y1 - y0) || 1, k = Math.max(0, best - 1 / len);
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, hit: true };
  }

  partner(ch) { return ch._arena ? ch._arena.tid : (ch._arenaWith || ''); }

  /** Is `host` inside a ring owned by the enemy of `team`? (Aide cannot attach there.) */
  insideEnemyRing(host, team) {
    if (!host._arenaWith) return false;
    const o = this.room.champs.get(host._arenaWith);
    return !!o && o.team !== team;
  }

  reset(ch) {
    this.pending = this.pending.filter((p) => p.ch !== ch);
    if (ch._arena) {
      const ob = this.room.objects.list.get(ch._arena.oid);
      if (ob) this.end(ob, 'em_dead');
      ch._arena = null;
    }
    ch._arenaWith = '';
  }
}
