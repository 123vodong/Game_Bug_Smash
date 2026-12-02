// server/game/moba/Charge.js — Roadmap R: unstoppable charge that carries a group. Spec: docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md section 2.3.
// Author: Duke Nguyen
//
// State on the champion: _charge { phase, slot, spec, dx, dy, goAt, left, amount, carried[], skipped:Set }, _unstoppableUntil.
// Windup: locked in place (the room skips the champion's own act while _charge is set), a hard CC cancels the cast.
// Go: moves at `speed`, unstoppable (Charge.blocks is consulted by room._applyCC and room._knockback), grabs enemies and drags them
// along as knockback victims (they cannot move, attack or cast). Land: carried units are released around the champion, damaged and
// knocked up through the standard hit pipeline; other enemies inside landRadius take half damage and no CC.
import { aimDir } from './SkillEngine.js';
import { CHAMP_RADIUS, clampToMap, distToSeg } from '../../../shared/moba/map.js';
import { clipMove, nearestFree } from '../../../shared/moba/nav.js';

const round = (v) => Math.round(v);
const FAN_PX = 160;     // lateral spread of the carried group
const FAN_AHEAD_PX = 60; // carried units ride this far in front of the charger

export class Charge {
  constructor(room) { this.room = room; }

  /** type 'charge' cast: start the windup. */
  start(ch, slot, spec, aim, now) {
    const cfg = spec.charge;
    if (!cfg || ch._charge) return false;
    const { dx, dy } = aimDir(ch, aim.x, aim.y);
    const end = clampToMap(ch.x + dx * cfg.range, ch.y + dy * cfg.range, 0);
    ch._charge = { phase: 'wind', slot, spec, dx, dy, goAt: now + cfg.windupMs, left: cfg.range, amount: this.room.skills.amount(ch, spec.dmg, slot), carried: [], skipped: new Set() };
    ch._castLockUntil = now + cfg.windupMs;
    ch.faceX = dx; ch.faceY = dy; ch.order = null; ch.atkTarget = ''; ch.nav = null;
    this.room._fx({ k: 'rush', sid: ch.id, phase: 'wind', x0: round(ch.x), y0: round(ch.y), x1: round(end.x), y1: round(end.y), ms: cfg.windupMs, w: 2 * cfg.grabRadius, color: spec.color });
    return true;
  }

  /** Is `t` ignoring CC right now (go phase)? */
  unstoppable(t, now) { return (t._unstoppableUntil || 0) > now; }

  /** room._applyCC gate: true = this CC key is ignored. Slows still apply. */
  blocks(t, key, now) {
    if (key === 'slow' || !this.unstoppable(t, now)) return false;
    this.room._fx({ k: 'ccBlock', id: t.id, type: key, why: 'unstoppable', x: round(t.x), y: round(t.y) });
    return true;
  }

  reset(ch) {
    if (ch._charge) this.release(ch, ch._charge);
    ch._charge = null; ch._unstoppableUntil = 0;
  }

  /** Free every carried unit where it is (death, cancel). */
  release(ch, c) {
    for (const u of c.carried) { u.knock = null; this.room._knocked?.delete(u); }
    c.carried = [];
  }

  _cancel(ch, c, now) {
    this.release(ch, c);
    ch._charge = null; ch._castLockUntil = 0;
    if (ch.cd[c.slot] > now) ch.cd[c.slot] = now + Math.round((ch.cd[c.slot] - now) * 0.5); // like a cancelled suppress strike: the cooldown is halved
  }

  /** Can `u` be grabbed? (never structures, objects, pets, Epics, wards; never untargetable, stasis or suppressed) */
  grabbable(ch, u, now) {
    const room = this.room;
    if (!u || u.team === ch.team || !room._isAlive(u) || u.resetting || u.epic) return false;
    if (u.etype === 'struct' || u.utype === 'obj' || u.utype === 'pet' || u.utype === 'ward') return false;
    if ((u._untargetUntil || 0) > now || (u._stasisUntil || 0) > now || (u.suppressUntil || 0) > now) return false;
    return u.etype === 'champ' || u.utype === 'minion' || u.utype === 'monster';
  }

  _grab(ch, c, x0, y0, now) {
    const room = this.room, cfg = c.spec.charge;
    if (c.carried.length >= cfg.maxCarry) return;
    const reach = (u) => distToSeg(u.x, u.y, x0, y0, ch.x, ch.y) <= cfg.grabRadius + (u.radius || CHAMP_RADIUS);
    const take = (u) => {
      if (c.carried.includes(u) || c.skipped.has(u.id) || !this.grabbable(ch, u, now) || !reach(u)) return;
      if (u.etype === 'champ' && (u._spellShieldUntil || 0) > now) { // the shield eats this unit's grab
        u._spellShieldUntil = 0; c.skipped.add(u.id);
        room._fx({ k: 'ccBlock', id: u.id, type: 'carry', why: 'shield', x: round(u.x), y: round(u.y) });
        return;
      }
      if (u.etype !== 'champ' && c.carried.filter((o) => o.etype !== 'champ').length >= cfg.maxCarryNonChampion) return;
      c.carried.push(u);
    };
    const foes = [];
    for (const u of room.champs.values()) if (u.team !== ch.team) foes.push(u);
    foes.sort((a, b) => Math.hypot(a.x - ch.x, a.y - ch.y) - Math.hypot(b.x - ch.x, b.y - ch.y));
    for (const u of foes) { if (c.carried.length < cfg.maxCarry) take(u); }
    if (c.carried.length >= cfg.maxCarry) return;
    const near = [...room._unitsNear(ch.x, ch.y, cfg.grabRadius + 140)].filter((u) => u.team !== ch.team);
    near.sort((a, b) => Math.hypot(a.x - ch.x, a.y - ch.y) - Math.hypot(b.x - ch.x, b.y - ch.y));
    for (const u of near) { if (c.carried.length < cfg.maxCarry) take(u); }
  }

  /** Put carried units in their fan slot in front of the charger (wall-clipped) and keep them displaced. */
  _drag(ch, c, now) {
    let n = c.carried.length;
    const px = -c.dy, py = c.dx;
    for (let i = 0; i < n; i++) {
      const u = c.carried[i];
      if (!this.room._isAlive(u) || (u._untargetUntil || 0) > now || (u._stasisUntil || 0) > now) { // a window that opens mid-carry frees it here
        u.knock = null; this.room._knocked?.delete(u); c.carried.splice(i, 1); i--; n--; continue;
      }
      const lat = n > 1 ? (i / (n - 1) - 0.5) * FAN_PX : 0;
      const want = clampToMap(ch.x + c.dx * FAN_AHEAD_PX + px * lat, ch.y + c.dy * FAN_AHEAD_PX + py * lat, 30);
      const p = clipMove(ch.x, ch.y, want.x, want.y, u.radius || CHAMP_RADIUS);
      u.x = p.x; u.y = p.y; u.nav = null;
      u.knock = { x0: u.x, y0: u.y, x1: u.x, y1: u.y, at: now, until: now + 1e9 };
      this.room._knocked?.add(u);
    }
  }

  _land(ch, c, now) {
    const room = this.room, cfg = c.spec.charge;
    const ids = [];
    const carried = c.carried;
    ch._charge = null; ch._unstoppableUntil = 0; ch._castLockUntil = 0;
    for (const u of carried) { u.knock = null; room._knocked?.delete(u); }
    if (!carried.length) {
      if (ch.cd[c.slot] > now) ch.cd[c.slot] = now + Math.round((ch.cd[c.slot] - now) * (1 - cfg.emptyRefundPct));
      room._fx({ k: 'rush', sid: ch.id, phase: 'land', x0: round(ch.x), y0: round(ch.y), x1: round(ch.x), y1: round(ch.y), ms: 0, w: 2 * cfg.landRadius, ids, color: c.spec.color });
      return;
    }
    const n = carried.length;
    carried.forEach((u, i) => { // release on a ring around the charger
      const a = Math.atan2(c.dy, c.dx) + Math.PI + ((i + 0.5) / n - 0.5) * Math.PI;
      const p = nearestFree(ch.x + Math.cos(a) * 110, ch.y + Math.sin(a) * 110, u.radius || CHAMP_RADIUS);
      u.x = p.x; u.y = p.y; u.nav = null;
    });
    const set = new Set(carried);
    for (const u of carried) {
      ids.push(u.id);
      if (u.etype === 'champ') u._spellShieldUntil = 0; // a shield gained mid-carry cannot undo the landing
      room.skills._applyHit(ch, u, c.spec, c.amount, now, ch.x, ch.y, c.dx, c.dy);
    }
    const half = { ...c.spec, airborne: null };
    const foes = [...room.champs.values(), ...room._unitsNear(ch.x, ch.y, cfg.landRadius + 80)];
    for (const u of foes) {
      if (set.has(u) || u.team === ch.team || !room._isAlive(u) || u.etype === 'struct' || u.utype === 'obj' || u.utype === 'pet' || u.utype === 'ward') continue;
      if (Math.hypot(u.x - ch.x, u.y - ch.y) > cfg.landRadius + (u.radius || 0) * 0.5) continue;
      room.skills._applyHit(ch, u, half, c.amount * 0.5, now, ch.x, ch.y, c.dx, c.dy, true);
    }
    room._fx({ k: 'rush', sid: ch.id, phase: 'land', x0: round(ch.x), y0: round(ch.y), x1: round(ch.x), y1: round(ch.y), ms: 0, w: 2 * cfg.landRadius, ids: ids.slice(0, 8), color: c.spec.color });
    if (n >= 3) room.kits.feed(`chargeMany:${ch.id}`, { a: ch.name, b: String(n) });
    else room.kits.feed(`charge:${ch.id}`, { a: ch.name });
  }

  tick(now, dt) {
    const room = this.room;
    for (const ch of room.champs.values()) {
      const c = ch._charge;
      if (!c) continue;
      if (ch.dead) { this.release(ch, c); ch._charge = null; ch._unstoppableUntil = 0; continue; }
      const cfg = c.spec.charge;
      if (c.phase === 'wind') {
        if (room.cc.hardOn(ch, now)) { this._cancel(ch, c, now); continue; }
        if (now < c.goAt) continue;
        c.phase = 'go';
        c.x0 = ch.x; c.y0 = ch.y;
        const travelMs = Math.round((cfg.range / cfg.speed) * 1000);
        ch._unstoppableUntil = cfg.unstoppable ? now + travelMs + 200 : 0;
        ch._castLockUntil = now + travelMs + 200;
        const end = clampToMap(ch.x + c.dx * cfg.range, ch.y + c.dy * cfg.range, 0);
        room._fx({ k: 'rush', sid: ch.id, phase: 'go', x0: round(ch.x), y0: round(ch.y), x1: round(end.x), y1: round(end.y), ms: travelMs, w: 2 * cfg.grabRadius, color: c.spec.color });
      }
      const step = Math.min(c.left, (cfg.speed * dt) / 1000);
      const x0 = ch.x, y0 = ch.y;
      const want = clampToMap(x0 + c.dx * step, y0 + c.dy * step, 30);
      let p = clipMove(x0, y0, want.x, want.y, CHAMP_RADIUS);
      let blocked = !!p.hit;
      const bc = room.objects.clip(x0, y0, p.x, p.y, CHAMP_RADIUS); // barricades and barriers stop the charge
      if (bc.hit) { p = bc; blocked = true; }
      ch.x = p.x; ch.y = p.y; ch.nav = null;
      c.left -= step;
      this._grab(ch, c, x0, y0, now);
      this._drag(ch, c, now);
      if (blocked || c.left <= 0.5) this._land(ch, c, now);
    }
  }

  /** `kit:charge:1` while winding up or charging. */
  tag(ch) { return ch._charge ? 'kit:charge:1' : ''; }
}
