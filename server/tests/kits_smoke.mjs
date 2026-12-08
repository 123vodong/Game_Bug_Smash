// server/tests/kits_smoke.mjs — fast smoke check of the v6 kit primitives against a fake room.
// Run: node server/tests/kits_smoke.mjs   (no server, no network)
// Covers: hold scale, portal teleport + gap lock, spend/resource gate, rewind restore, link share (never lethal), turret heat explode.
// Author: Duke Nguyen
import assert from 'node:assert/strict';
import { CHAMPIONS, KIT_TUNING } from '../../shared/moba/champions.js';
import { SkillEngine } from '../game/moba/SkillEngine.js';
import { Kits } from '../game/moba/Kits.js';
import { Objects } from '../game/moba/Objects.js';
import { Rewind } from '../game/moba/Rewind.js';
import { Cc } from '../game/moba/Cc.js';
import { Cv } from '../game/moba/Cv.js';
import { Chain } from '../game/moba/Chain.js';
import { Grapple } from '../game/moba/Grapple.js';
import { Ricochet } from '../game/moba/Ricochet.js';

const fx = [];
const room = {
  champs: new Map(), units: new Map(), structs: new Map(), _knocked: new Set(), _nextUnitId: 1,
  state: { phase: 'playing', units: new Map() },
  _fx: (e) => fx.push(e), _feed() {}, _syncUnit() {}, _syncStruct() {}, _giveGold() {}, _petOf: () => null,
  _isAlive: (e) => !!e && (e.etype === 'champ' ? !e.dead : e.alive),
  canSee: () => true, _cancelRecall() {}, _resumePath() {},
  _heal(c, a) { c.hp = Math.min(c.maxHp, c.hp + a); },
  _addShield() {}, _addBuff() {}, _applyCC() {}, _knockback() {},
  _teleport(e, x, y) { e.x = x; e.y = y; },
  _dealDamage(src, t, raw) { t.hp -= raw; t.dmgTaken = (t.dmgTaken || 0) + raw; return raw; },
  _skillTarget(ch, aim, champOnly, range) {
    if (aim?.id && room.champs.has(aim.id)) return room.champs.get(aim.id);
    for (const c of room.champs.values()) {
      if (!c.dead && c.team !== ch.team && Math.hypot(c.x - ch.x, c.y - ch.y) <= range + 100) return c;
    }
    return null;
  },
  arena: { clip: (x0, y0, x1, y1) => ({ hit: false, x: x1, y: y1 }) },
  roster3: { onLand() {}, reset() {} },
};
room.cc = new Cc(room);
room.skills = new SkillEngine(room);
room.kits = new Kits(room);
room.objects = new Objects(room);
room.rewind = new Rewind(room);
room.cv = new Cv(room);
room.chain = new Chain(room);
room.grapple = new Grapple(room);
room.ricochet = new Ricochet(room);

let n = 0;
function champ(key, team, x, y) {
  const def = CHAMPIONS[key];
  const ch = {
    id: `c${++n}`, etype: 'champ', team, champ: key, def, name: key, x, y, radius: 30, faceX: 1, faceY: 0, dead: false,
    level: 6, ad: 80, ap: 80, maxHp: 1000, hp: 1000, cd: { q: 0, w: 0, e: 0, r: 0 }, ranks: { q: 1, w: 1, e: 1, r: 1 },
    stunnedUntil: 0, rootedUntil: 0, slowUntil: 0, slowPct: 0, buffs: [], shields: [], _marks: {}, _recast: {},
  };
  room.kits.reset(ch);
  room.champs.set(ch.id, ch);
  return ch;
}
const aimAt = (x, y) => ({ x, y, id: '' });
const T0 = 1_000_000;

// 1. hold scale: charge 0 / 1 / quick-cast tap
{
  const t = champ('tester', 'blue', 3000, 3000);
  const q = t.def.skills.q;
  const p0 = room.kits.prepare(t, q, { f: 0 }), p1 = room.kits.prepare(t, q, { f: 1 }), pq = room.kits.prepare(t, q, { f: q.hold.quick });
  assert.equal(Math.round(p0.spec.range), Math.round(q.range * q.hold.scale.range[0]));
  assert.equal(Math.round(p1.spec.range), Math.round(q.range * q.hold.scale.range[1]));
  assert.ok(Math.abs(p0.mul - q.hold.scale.dmg[0]) < 1e-9 && Math.abs(p1.mul - q.hold.scale.dmg[1]) < 1e-9);
  assert.ok(pq.mul > p0.mul && pq.mul < p1.mul);
  // hold protocol: start, fraction, cancel
  room.kits.holdStart(t, 'q', q, aimAt(3500, 3000), T0);
  assert.equal(room.kits.holdFraction(t._hold, T0 + q.hold.maxMs + 500), 1);
  assert.ok(room.kits.holdCancel(t) && !t._hold);
}

// 2. spend gate + consume
{
  const m = champ('model', 'blue', 3000, 3000);
  m._res.orbs = 0;
  assert.equal(room.kits.prepare(m, m.def.skills.w), null, 'W needs >= 1 orb');
  assert.ok(room.kits.prepare(m, m.def.skills.q), 'Q needs none');
  m._res.orbs = 2.5;
  const pr = room.kits.prepare(m, m.def.skills.r);
  assert.equal(pr.units, 2); assert.ok(Math.abs(pr.mul - (1 + 2 * m.def.skills.r.spend.per.dmg)) < 1e-9);
  room.kits.commit(m, 'r', m.def.skills.r, pr, T0, 80000, aimAt(3000, 3000), {});
  assert.ok(Math.abs(m._res.orbs - 0.5) < 1e-9);
}

// 3. portal: place A, recast B, teleport, gap lock
{
  const s = champ('stack', 'blue', 3000, 3000);
  const e = s.def.skills.e;
  assert.ok(room.skills.cast(s, 'e', e, aimAt(3300, 3000), T0));
  assert.ok(room.skills.recast(s, 'e', e, aimAt(3300, 2400), T0 + 500, null));
  const ends = [...room.objects.list.values()].filter((o) => o.kind === 'portal');
  assert.equal(ends.length, 2);
  const [A, B] = ends;
  const walker = champ('pixel', 'red', A.x, A.y); // open filter: enemies may enter
  let now = T0 + 600;
  room.objects.tick(now);
  assert.ok(Math.hypot(walker.x - B.x, walker.y - B.y) < B.r + 60, 'walker exits at B');
  const at = { x: walker.x, y: walker.y };
  walker.x = A.x; walker.y = A.y; // stepping back in during the gap lock does nothing
  now += KIT_TUNING.OBJ_TICK_MS + 1;
  room.objects.tick(now);
  assert.equal(walker.x, A.x); assert.notEqual(at.x, undefined);
  now += e.obj.gapMs + 200; // lock expired: teleports again
  room.objects.tick(now);
  assert.ok(Math.hypot(walker.x - B.x, walker.y - B.y) < B.r + 60);
  room.objects.clear(true);
}

// 4. rewind restore (Pager R: position + HP of 3 s ago)
{
  const p = champ('oncall', 'blue', 3000, 3000);
  const a = champ('dev', 'blue', 3200, 3000);
  for (let i = 0; i <= 16; i++) { // 4 s of history, one sample per 250 ms
    if (i === 8) { a.x = 3600; a.hp = 300; p.x = 3400; } // moved + hurt after the sample 3 s back
    room.rewind._sampleAt = 0; room.rewind.sample(T0 + i * 250);
  }
  a.hp = 200; a.stunnedUntil = T0 + 99999;
  assert.ok(room.rewind.rewind(p, 'r', p.def.skills.r, T0 + 4000));
  assert.ok(a.hp >= 1000 - 1, 'ally HP restored to the old sample'); assert.equal(a.stunnedUntil, 0, 'cleansed');
  assert.ok(Math.abs(a.x - 3200) < 80 && Math.abs(p.x - 3000) < 80, 'positions restored');
  const rw = fx.filter((f) => f.k === 'rewind').pop();
  assert.ok(rw.list.length >= 2 && rw.list.length <= 6); // earlier test champions of the same team are in radius too
}

// 5. link share: never lethal, never re-shared
{
  const h = champ('hr', 'blue', 4400, 4400); // far from the other test champions so the nearest partner is unambiguous
  const a = champ('dev', 'blue', 4500, 4400), b = champ('pixel', 'blue', 4600, 4400);
  assert.ok(room.rewind.link(h, 'w', h.def.skills.w, { x: a.x, y: a.y, id: a.id }, T0));
  b.hp = 5; h.hp = 5; a.hp = 500; // whichever one is the partner is nearly dead
  const left = room.rewind.shareDamage(a, 400, T0 + 10);
  assert.ok(b.hp >= 1 && h.hp >= 1, 'partner never dies from shared damage');
  assert.ok(left >= 400 * 0.5 && left <= 400, 'victim keeps at least the unshared half');
  assert.ok([b.id, h.id].includes(room.rewind.linkPartner(a.id))); // the caster counts as a partner candidate
}

// 6. turret heat -> explode
{
  const v = champ('embedded', 'blue', 3000, 3000);
  const foe = champ('stack', 'red', 3200, 3000);
  foe.hp = foe.maxHp = 100000;
  assert.ok(room.skills.cast(v, 'q', v.def.skills.q, aimAt(3050, 3000), T0));
  assert.equal(v._ntur, 1);
  let now = T0, boom = false;
  for (let i = 0; i < 160 && !boom; i++) {
    now += KIT_TUNING.OBJ_TICK_MS;
    room.objects.tick(now);
    boom = fx.some((f) => f.k === 'objEnd' && f.boom);
  }
  assert.ok(boom, 'turret exploded at max heat');
  assert.ok(fx.some((f) => f.k === 'objHeat' && f.h === 10), 'heat reached 10 tenths');
  assert.ok((foe.dmgTaken || 0) > 0 && v._ntur === 0);
  room.objects.clear(true);
  assert.equal(room.objects.list.size, 0);
}

// 7. Lint R sequential electric pin chain: connects 1 -> 2 -> 3 in placement order (never 1 -> 3)
{
  const l = champ('lint', 'blue', 5400, 5400);
  // L-shaped triangle: P1=(5400, 5200), P2=(5800, 5200), P3=(5800, 5600)
  // Midpoint 1->2 = (5600, 5200); midpoint 2->3 = (5800, 5400); skipped diagonal 1->3 = (5600, 5400)
  const foe12 = champ('dev', 'red', 5600, 5200);
  const foe23 = champ('stack', 'red', 5800, 5400);
  const foeSkip = champ('pixel', 'red', 5600, 5400);
  for (const f of [foe12, foe23, foeSkip]) { f.hp = f.maxHp = 5000; f.dmgTaken = 0; }
  const fx0 = fx.length;
  assert.ok(room.skills.cast(l, 'q', l.def.skills.q, aimAt(5400, 5200), T0));
  assert.ok(room.skills.cast(l, 'q', l.def.skills.q, aimAt(5800, 5200), T0 + 10));
  assert.ok(room.skills.cast(l, 'q', l.def.skills.q, aimAt(5800, 5600), T0 + 20));
  assert.ok(room.objects.resolve(l, 'r', l.def.skills.r, T0 + 50));
  const chains = fx.slice(fx0).filter((f) => f.k === 'zap' && f.style === 'resolveChain');
  assert.equal(chains.length, 2, '3 pins emit exactly 2 sequential arcs (1->2 and 2->3)');
  assert.equal(chains[0].idx, 0); assert.equal(chains[1].idx, 1);
  assert.ok(foe12.dmgTaken > 0, 'enemy between P1 and P2 is shocked');
  assert.ok(foe23.dmgTaken > 0, 'enemy between P2 and P3 is shocked');
  assert.equal(foeSkip.dmgTaken, 0, 'enemy on skipped diagonal P1->P3 is NOT shocked');
  room.objects.clear(true);
}

// 8. Round 15 FX payload contracts: ccBlock, summon (Clip W), cv (take/deny), and *End (dashChainEnd, grappleEnd, ricochetEnd)
{
  // 8a. ccBlock (spell shield + hard-CC immune)
  const src = champ('wire', 'blue', 2200, 2200);
  const tgt = champ('dev', 'red', 2300, 2200);
  tgt._spellShieldUntil = T0 + 3000;
  let fx0 = fx.length;
  assert.equal(room.cc.apply(tgt, 'charm', { ms: 1000 }, T0, src), false, 'spell shield blocks charm');
  const blkShield = fx.slice(fx0).find((e) => e.k === 'ccBlock' && e.why === 'shield');
  assert.ok(blkShield && blkShield.id === tgt.id && blkShield.type === 'charm', 'ccBlock shield payload verified');

  tgt._ccImmuneUntil = T0 + 3000;
  fx0 = fx.length;
  assert.equal(room.cc.apply(tgt, 'airborne', { ms: 800 }, T0, src), false, 'immune blocks airborne');
  const blkImm = fx.slice(fx0).find((e) => e.k === 'ccBlock' && e.why === 'immune');
  assert.ok(blkImm && blkImm.id === tgt.id && blkImm.type === 'airborne', 'ccBlock immune payload verified');

  // 8b. summon (Clip W Ring Light aura)
  const clip = champ('clip', 'blue', 2400, 2400);
  fx0 = fx.length;
  assert.equal(room.rewind.summon(clip, 'w', clip.def.skills.w, aimAt(2650, 2400), T0), true, 'Clip W summon succeeds');
  const sumEv = fx.slice(fx0).find((e) => e.k === 'summon');
  assert.ok(sumEv && sumEv.sid === clip.id && sumEv.kind === 'light' && sumEv.r > 0 && sumEv.ms > 0 && room.units.has(sumEv.id), 'summon payload includes id/kind/r/ms/color and unit');
  room.rewind.removeDrone(clip, true);

  // 8c. Recruiter CV Resume drop + take + deny
  const rec = champ('recruiter', 'blue', 3800, 3800);
  const foe = champ('stack', 'red', 4300, 3800);
  rec.hp = 600;
  rec.cd.q = T0 + 8000;
  fx0 = fx.length;
  room.cv.drop(rec, 1, 3800, 3800, T0);
  const cvObj1 = fx.slice(fx0).find((e) => e.k === 'obj' && e.kind === 'cv');
  assert.ok(cvObj1 && cvObj1.sid === rec.id && cvObj1.team === 'blue' && cvObj1.ms > 0, 'cv obj spawn payload verified');
  fx0 = fx.length;
  room.cv.tick(T0 + 200);
  const cvTake = fx.slice(fx0).find((e) => e.k === 'objEnd' && e.oid === cvObj1.oid);
  assert.ok(cvTake && cvTake.by === 'take' && cvTake.id === rec.id, 'cv take objEnd payload verified');
  assert.ok(rec.hp > 600 && rec.cd.q < T0 + 8000, 'cv take heals and reduces cooldown');

  fx0 = fx.length;
  room.cv.drop(rec, 1, foe.x, foe.y, T0 + 300);
  const cvObj2 = fx.slice(fx0).find((e) => e.k === 'obj' && e.kind === 'cv');
  assert.ok(cvObj2, 'second cv dropped at enemy position');
  fx0 = fx.length;
  room.cv.tick(T0 + 600);
  const cvDeny = fx.slice(fx0).find((e) => e.k === 'objEnd' && e.oid === cvObj2.oid);
  assert.ok(cvDeny && cvDeny.by === 'deny' && cvDeny.id === foe.id, 'cv deny objEnd payload verified');
  room.cv.clear();

  // 8d. dashChainEnd (Closer Q)
  const closer = champ('closer', 'blue', 2600, 2600);
  closer.cd.q = T0 + 6000;
  fx0 = fx.length;
  room.chain.start(closer, 'q', closer.def.skills.q, T0);
  assert.ok(fx.slice(fx0).some((e) => e.k === 'dashChain' && e.sid === closer.id && e.step === 1), 'dashChain start emitted');
  room.chain.tick(T0 + closer.def.skills.q.recast.ms + 50);
  const dcEnd = fx.slice(fx0).find((e) => e.k === 'dashChainEnd' && e.sid === closer.id);
  assert.ok(dcEnd && dcEnd.why === 'expire', 'dashChainEnd expire payload verified');

  // 8e. grappleEnd (Cabler Q)
  const cabler = champ('cabler', 'blue', 2800, 2600);
  cabler._grapple = { mode: 'anchor', pts: [{ x: 2800, y: 2600 }], seg: 0, hookUntil: T0, speed: 900, hit: new Set() };
  fx0 = fx.length;
  room.grapple.end(cabler, 'done');
  const gEndDone = fx.slice(fx0).find((e) => e.k === 'grappleEnd' && e.sid === cabler.id);
  assert.ok(gEndDone && gEndDone.why === 'done', 'grappleEnd done payload verified');
  cabler._grapple = { mode: 'anchor', pts: [{ x: 2800, y: 2600 }], seg: 0, hookUntil: T0, speed: 900, hit: new Set() };
  fx0 = fx.length;
  room.grapple.reset(cabler);
  const gEndCancel = fx.slice(fx0).find((e) => e.k === 'grappleEnd' && e.sid === cabler.id);
  assert.ok(gEndCancel && gEndCancel.why === 'cancel', 'grappleEnd cancel payload verified');

  // 8f. ricochetEnd (Viral R: blocked by spell shield + done)
  const viral = champ('viral', 'blue', 3100, 2600);
  const vTgt = champ('pixel', 'red', 3300, 2600);
  vTgt._spellShieldUntil = T0 + 3000;
  viral.cd.r = T0 + 40000;
  fx0 = fx.length;
  assert.equal(room.ricochet.cast(viral, 'r', viral.def.skills.r, { x: vTgt.x, y: vTgt.y, id: vTgt.id }, T0), true);
  const rEndBlk = fx.slice(fx0).find((e) => e.k === 'ricochetEnd' && e.sid === viral.id);
  assert.ok(rEndBlk && rEndBlk.why === 'blocked', 'ricochetEnd blocked payload verified');

  vTgt._spellShieldUntil = 0;
  viral.cd.r = T0 + 40000;
  fx0 = fx.length;
  assert.equal(room.ricochet.cast(viral, 'r', viral.def.skills.r, { x: vTgt.x, y: vTgt.y, id: vTgt.id }, T0 + 100), true);
  assert.ok(fx.slice(fx0).some((e) => e.k === 'ricochet' && e.sid === viral.id), 'ricochet start emitted');
  assert.ok(fx.slice(fx0).some((e) => e.k === 'ricochetHop' && e.sid === viral.id && e.tid === vTgt.id), 'ricochetHop emitted');
  room.ricochet.end(viral, 'done', T0 + 250);
  const rEndDone = fx.slice(fx0).find((e) => e.k === 'ricochetEnd' && e.sid === viral.id);
  assert.ok(rEndDone && rEndDone.why === 'done', 'ricochetEnd done payload verified');
}
console.log('kits smoke: all checks passed');
