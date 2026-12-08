// OfflineBatch2: OfflineSim parity for Ledger, Roadmap, Recruiter, Arch, Cloudy and Router
// (docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md section 2; server twins in server/game/moba/*).
// Every function takes the sim first; OfflineSim keeps only one-line hooks into these. Fx fields match the contract (section 5).
import * as R from '../../../shared/moba/rules.js';
import { CHAMPIONS, KIT_TUNING as K, skillDamageType } from '../../../shared/moba/champions.js';
import { CHAMP_RADIUS } from '../../../shared/moba/map.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rd = Math.round;
const MELEE_MAX = K.MELEE_MAX_RANGE ?? 200;
const kitOf = (c) => CHAMPIONS[c.champ]?.kit || {};
const modsOf = (c) => kitOf(c).stance?.mods?.[c._stance] || null;

// ───────────── state ─────────────
export function b2Init(sim, c) {
  c._budget = 0; c._budgetMax = 0; c._budgetFull = !!kitOf(c).budget; c._budgetHitAt = 0; c._overdraftUntil = 0;
  c._flightUntil = 0; c._flightHide = null; c._landedAt = 0; c._noAtk = false;
  c._unstoppableUntil = 0; c._rush = null; c._chWind = null;
  c._cdrLog = []; c._cvHit = {}; c._kick = {}; c._hotMig = 0; c._hopFx = { at: 0, n: 0 };
}
/** Death / champion switch: flight, charge and CC immunity end (no refunds). */
export function b2Down(sim, c) {
  if (c._flightUntil > 0) endFlight(sim, c, 'death');
  c._rush = null; c._chWind = null; c._unstoppableUntil = 0; c._carried = null;
}

/** Forced and cast stance changes share this: same side effects as a stance skill (fx, recast window cleared, stat mods). */
export function setStance(sim, c, name) {
  if (c._stance === name) return;
  c._stance = name; c._recast = {};
  sim.emit('fx', { k: 'stance', sid: c.id, name });
  sim._recalc(c, false);
}

/** Stance mods (spec 2.1) applied on top of the normal stat recalc: range, as, adPct, msPct, armorPct, mrPct, noAttack. */
export function b2Recalc(sim, c, def, b, g, it) {
  const m = modsOf(c);
  c._noAtk = !!m?.noAttack;
  if (!m) return;
  if (m.msPct) { const b0 = b.ms + it.ms; c.ms = Math.round(Math.max(b0 * 0.4, c.ms + b0 * m.msPct)); }
  if (m.as) c.as = +(c.as + R.statAt(b.as, g.as, c.level) * m.as).toFixed(3);
  if (m.adPct) c.ad = Math.round(c.ad * (1 + m.adPct));
  if (m.armorPct) c.armor = Math.round(c.armor * (1 + m.armorPct));
  if (m.mrPct) c.mr = Math.round(c.mr * (1 + m.mrPct));
  if (m.range != null) c.range = m.range;
}

// ───────────── budget (Ledger) ─────────────
const bcfg = (c) => kitOf(c).budget || null;
export function budgetRefresh(c) {
  const k = bcfg(c); if (!k) return;
  const max = Math.max(1, R.scaledAmount(k.max, c.level, 0, 0, c.maxHp));
  if (c._budgetFull) { c._budget = max; c._budgetFull = false; }
  else if (max > c._budgetMax && c._budgetMax > 0 && c._stance !== k.forms.broke) c._budget += max - c._budgetMax;
  c._budgetMax = max; c._budget = Math.min(c._budget, max);
}
const bpct = (c) => (c._budgetMax > 0 ? Math.max(0, Math.min(100, Math.round((c._budget / c._budgetMax) * 100))) : 0);
const bfx = (sim, c, ev) => sim.emit('fx', { k: 'budget', id: c.id, ev, pct: bpct(c), x: rd(c.x), y: rd(c.y) });
/** Damage after mitigation and shields: the bar eats physical / magic (not true) damage; returns what reaches HP. */
export function b2Absorb(sim, c, dmg, trueDmg) {
  const k = bcfg(c); if (!k) return dmg;
  budgetRefresh(c);
  c._budgetHitAt = sim.t;
  if (trueDmg || !(c._budget > 0) || c._stance === k.forms.broke) return dmg;
  const take = Math.min(c._budget, dmg);
  c._budget -= take; c._lastAbs = take;
  if (c._budget <= 0.01) {
    c._budget = 0; c._overdraftUntil = sim.t + k.overdraftMs;
    setStance(sim, c, k.forms.broke);
    bfx(sim, c, 'break');
  }
  return dmg - take;
}
/** `abs` field for the next `hit` fx on this target (client-only grey number). */
export function b2HitAbs(e) { const a = e._lastAbs; if (!a) return {}; e._lastAbs = 0; return { abs: rd(a) }; }
function exitOverdraft(sim, c, restorePct, hpCostPct = 0) {
  const k = bcfg(c); if (!k || c._stance !== k.forms.broke) return false;
  if (hpCostPct > 0) c.hp = Math.max(Math.min(c.hp, k.hpFloor), c.hp - hpCostPct * c.maxHp);
  c._overdraftUntil = 0; budgetRefresh(c);
  c._budget = restorePct * c._budgetMax; c._budgetHitAt = sim.t;
  setStance(sim, c, k.forms.ok);
  bfx(sim, c, 'restore');
  return true;
}

// ───────────── flight (Arch) ─────────────
export function startFlight(sim, ctx) {
  const c = ctx.c, f = ctx.getSk().flight, t = sim.t;
  if (!f || c._flightUntil > t) return;
  c._flightUntil = t + f.ms; c._flightHide = new Set(f.hideFrom || []);
  setStance(sim, c, 'flight');
  sim._cancelRecall(c);
  sim.emit('fx', { k: 'flight', sid: c.id, on: 1, ms: f.ms });
}
function endFlight(sim, c, why) {
  if (!(c._flightUntil > 0)) return;
  c._flightUntil = 0; c._landedAt = sim.t;
  if (why !== 'death') setStance(sim, c, 'base');
  sim.emit('fx', { k: 'flight', sid: c.id, on: 0, ms: 0, why });
}
const classOf = (sim, a) => {
  if (a.kind === 'tower' || a.kind === 'core') return 'tower';
  if (a.champ) return (CHAMPIONS[a.champ]?.base?.range ?? 999) <= MELEE_MAX ? 'melee' : '';
  if (R.MINIONS[a.kind]) return 'minion';
  return a.campId !== undefined ? 'monster' : '';
};
/** hideFrom: can `att` neither target nor auto-attack the flying champion `t`? Skills never call this. */
export function b2Hides(sim, att, t) {
  if (!(t?._flightUntil > sim.t) || !t._flightHide) return false;
  const k = classOf(sim, att);
  return !!k && t._flightHide.has(k);
}

// ───────────── charge (Roadmap) ─────────────
const rushFx = (sim, c, phase, o) => sim.emit('fx', { k: 'rush', sid: c.id, phase, ...o, color: CHAMPIONS[c.champ]?.color });
export function startCharge(sim, ctx) {
  const c = ctx.c, sk = ctx.getSk(), ch = sk.charge, t = sim.t;
  let dx = ctx.aimX - c.x, dy = ctx.aimY - c.y, d = Math.hypot(dx, dy);
  if (d < 1) { dx = c.facing || 1; dy = 0; d = 1; }
  dx /= d; dy /= d;
  const x1 = c.x + dx * ch.range, y1 = c.y + dy * ch.range, wu = { until: t + ch.windupMs, moveSlow: 0.5 };
  c._windup = wu; c._chWind = wu; c._order = null; c._nav = null;
  rushFx(sim, c, 'wind', { x0: rd(c.x), y0: rd(c.y), x1: rd(x1), y1: rd(y1), ms: ch.windupMs, w: ch.grabRadius * 2 });
  sim._timers.push([wu.until, () => {
    if (c._chWind !== wu) return;
    c._chWind = null;
    if (c._windup !== wu || !sim._alive(c)) { // a hard CC cancelled the windup: mana spent, cooldown cut to 50%
      const key = `cd${ctx.slot.toUpperCase()}`;
      c[key] = sim.t + Math.max(0, (c[key] || 0) - sim.t) * 0.5;
      return;
    }
    c._windup = null;
    goCharge(sim, c, sk, dx, dy);
  }]);
}
function goCharge(sim, c, sk, dx, dy) {
  const ch = sk.charge, t = sim.t, x0 = c.x, y0 = c.y;
  const want = sim.world.clampToMap(x0 + dx * ch.range, y0 + dy * ch.range);
  let end = sim.nav.clipMove(x0, y0, want.x, want.y, CHAMP_RADIUS);
  const co = sim._clipObjs(x0, y0, end.x, end.y, CHAMP_RADIUS); if (co.hit) end = { x: co.x, y: co.y };
  const len = Math.hypot(end.x - x0, end.y - y0), ms = Math.max(1, (len / ch.speed) * 1000);
  c._rush = { sk, x0, y0, end, start: t, until: t + ms, carried: [], dx, dy };
  c._unstoppableUntil = Infinity;
  rushFx(sim, c, 'go', { x0: rd(x0), y0: rd(y0), x1: rd(end.x), y1: rd(end.y), ms: rd(ms), w: ch.grabRadius * 2 });
}
/** The grab, per tick, over the foes near the champion: champions first, then fillers, spell shield blocks a unit's grab. */
function grab(sim, c, rs) {
  const ch = rs.sk.charge;
  if (rs.carried.length >= ch.maxCarry) return;
  const foes = [];
  const add = (e) => {
    if (!sim._alive(e) || e.team === c.team) return;
    if (e.kind === 'tower' || e.kind === 'core' || e.kind === 'obj' || e.kind === 'pet' || e.kind === 'ward' || R.EPICS[e.kind] || rs.carried.includes(e)) return;
    if (e.champ ? (e._untargetUntil || 0) > sim.t || (e._stasisUntil || 0) > sim.t : false) return;
    if (!e.champ && e.kind !== 'dummy' && !R.MINIONS[e.kind] && e.campId === undefined) return;
    const d = dist(e, c);
    if (d <= ch.grabRadius + sim._radius(e)) foes.push({ e, d });
  };
  sim.state.champions.forEach(add); sim.state.units.forEach(add);
  foes.sort((a, b) => (!!b.e.champ - !!a.e.champ) || a.d - b.d);
  let fillers = rs.carried.filter((u) => !u.champ).length;
  for (const { e } of foes) {
    if (rs.carried.length >= ch.maxCarry) break;
    if (!e.champ && fillers >= (ch.maxCarryNonChampion ?? ch.maxCarry)) continue;
    if (e.champ && (e._spellShieldUntil || 0) > sim.t) { // consumed, the unit is not carried
      e._spellShieldUntil = 0;
      sim.emit('fx', { k: 'ccBlock', id: e.id, type: 'carry', why: 'shield', x: rd(e.x), y: rd(e.y) });
      continue;
    }
    rs.carried.push(e); if (!e.champ) fillers++;
  }
}
function endCharge(sim, c, rs) {
  const sk = rs.sk, ch = sk.charge, t = sim.t;
  c._rush = null; c._unstoppableUntil = 0;
  const key = 'cdR';
  if (!rs.carried.length) { c[key] = t + Math.max(0, (c[key] || 0) - t) * (1 - ch.emptyRefundPct); rushFx(sim, c, 'land', { x0: rd(c.x), y0: rd(c.y), x1: rd(c.x), y1: rd(c.y), ms: 0, w: ch.grabRadius * 2, ids: [] }); return; }
  const dmg = R.scaledAmount(sk.dmg, c.level, c.ad, c.ap, c.maxHp), type = skillDamageType(sk);
  const ids = [];
  for (const u of rs.carried) {
    u._carriedUntil = 0;
    const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * (ch.landRadius - 80);
    const q = sim.nav.nearestFree(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, u.champ ? CHAMP_RADIUS : 22);
    u.x = q.x; u.y = q.y;
    if (u.champ) { u._order = null; u._nav = null; ids.push(u.id); }
    sim._damage(u, dmg, c, false, false, type, { kind: 'skill', slot: 'r' });
    if (u.champ && sim._alive(u) && sk.airborne) sim._ccApply(c, u, 'airborne', sk.airborne);
  }
  const hitSet = new Set(rs.carried.map((u) => u.id));
  const around = (e) => { if (sim._alive(e) && e.team !== c.team && !hitSet.has(e.id) && (e.champ || e.kind === 'dummy' || R.MINIONS[e.kind] || e.campId !== undefined) && !R.EPICS[e.kind] && dist(e, c) <= ch.landRadius + sim._radius(e)) sim._damage(e, dmg * 0.5, c, false, false, type, { kind: 'skill', slot: 'r' }); };
  sim.state.champions.forEach(around); sim.state.units.forEach(around);
  rushFx(sim, c, 'land', { x0: rd(c.x), y0: rd(c.y), x1: rd(c.x), y1: rd(c.y), ms: 0, w: ch.grabRadius * 2, ids: ids.slice(0, 4) });
}
function rushTick(sim, c, t) {
  const rs = c._rush; if (!rs) return;
  c._order = null; c._nav = null; c.targetId = '';
  const f = Math.min(1, (t - rs.start) / Math.max(1, rs.until - rs.start));
  c.x = rs.x0 + (rs.end.x - rs.x0) * f; c.y = rs.y0 + (rs.end.y - rs.y0) * f;
  sim._placePet(c);
  grab(sim, c, rs);
  const n = rs.carried.length, px = -rs.dy, py = rs.dx; // carried units hang in a 160 px fan around the runner
  rs.carried.forEach((u, i) => {
    if (!sim._alive(u)) return;
    const lat = n > 1 ? (i / (n - 1) - 0.5) * 160 : 0;
    const q = sim.nav.nearestFree(c.x + px * lat + rs.dx * 50, c.y + py * lat + rs.dy * 50, u.champ ? CHAMP_RADIUS : 22);
    u.x = q.x; u.y = q.y; u._carriedUntil = t + 250;
    if (u.champ) { u._dispUntil = t + 250; u._order = null; u._nav = null; }
  });
  if (f >= 1) endCharge(sim, c, rs);
}
/** CC against an unstoppable champion is ignored (ccBlock why 'unstoppable'); returns true when blocked. */
export function b2Block(sim, e, type) {
  if (!(e?._unstoppableUntil > sim.t)) return false;
  sim.emit('fx', { k: 'ccBlock', id: e.id, type, why: 'unstoppable', x: rd(e.x), y: rd(e.y) });
  return true;
}

// ───────────── CV pickups (Recruiter) ─────────────
const cvCfg = (c) => kitOf(c).cv || null;
const cvList = (sim) => (sim._cvs ||= []);
const liveCv = (sim, c) => cvList(sim).filter((v) => v.owner === c.id);
function cvEnd(sim, v, by, who) {
  const i = cvList(sim).indexOf(v); if (i < 0) return;
  cvList(sim).splice(i, 1);
  sim.emit('fx', { k: 'objEnd', oid: v.oid, by, ...(who ? { id: who } : {}) });
}
export function cvDrop(sim, c, x, y, n) {
  const k = cvCfg(c); if (!k) return;
  for (let i = 0; i < n; i++) {
    const p = sim.nav.nearestFree(x + (n > 1 ? (i ? 26 : -26) : 0), y, 20), mine = liveCv(sim, c);
    if (mine.length >= k.max) cvEnd(sim, mine[0], 'expire');
    const v = { oid: `cv_${++sim._uid}`, owner: c.id, team: c.team, x: p.x, y: p.y, until: sim.t + k.ms, safe: new Set() };
    sim.state.champions.forEach((e) => { if (!e.dead && e.team !== c.team && dist(e, v) <= k.r + 30) v.safe.add(e.id); }); // the victim standing on it does not deny it until it steps off
    cvList(sim).push(v);
    sim.emit('fx', { k: 'obj', kind: 'cv', oid: v.oid, sid: c.id, team: c.team, x: rd(v.x), y: rd(v.y), ms: k.ms });
  }
}
function cvCollect(sim, c, v) {
  const k = cvCfg(c); if (!k) return;
  cvEnd(sim, v, 'take', c.id);
  sim._healChamp(c, R.scaledAmount(k.heal, c.level, c.ad, c.ap, c.maxHp), c, true);
  const t = sim.t;
  c._cdrLog = c._cdrLog.filter((e) => t - e.t < k.capWindowMs);
  const used = c._cdrLog.reduce((s, e) => s + e.ms, 0), unit = k.cdrMs.q || 1;
  const f = Math.max(0, Math.min(1, (k.capMs - used) / unit)); // past the cap the CV still heals but gives no CDR
  if (f <= 0) return;
  c._cdrLog.push({ t, ms: unit * f });
  for (const s of ['q', 'w', 'e', 'r']) { const key = `cd${s.toUpperCase()}`; if ((c[key] || 0) > t) c[key] = Math.max(t, c[key] - k.cdrMs[s] * f); }
}
/** A skill of `c` hit `e`: champions victims drop a CV (once per victimGapMs); Roadmap's Kickoff shield lives here too. */
export function b2OnSkillHit(sim, c, e) {
  const t = sim.t, k = cvCfg(c);
  if (k && e.champ) {
    const gap = k.onSkillHit?.victimGapMs ?? 2000;
    if ((c._cvHit[e.id] || 0) <= t) { c._cvHit[e.id] = t + gap; cvDrop(sim, c, e.x, e.y, k.onSkillHit?.perVictim ?? 1); }
  }
  if (CHAMPIONS[c.champ]?.id === 'roadmap' && e.champ) { // Kickoff Meeting: first skill per champion per 8 s, up to 3 champions
    const live = Object.values(c._kick).filter((u) => u > t).length;
    if ((c._kick[e.id] || 0) <= t && live < 3) {
      c._kick[e.id] = t + 8000;
      sim._grantShield(c, Math.round(0.06 * c.maxHp), t + 3000, c, 'add');
    }
  }
}
export function b2OnKill(sim, killer, target) {
  const k = killer && cvCfg(killer); if (!k || !target.champ) return;
  cvDrop(sim, killer, target.x, target.y, k.onTakedown ?? 2);
}
/** After a cast: budget gain / Bailout, Poach drops, Headhunted collects, Arch Land, Hot Migration, Pattern Reuse. */
export function b2PostCast(sim, ctx, free) {
  const c = ctx.c, sk = ctx.getSk(), t = sim.t, slot = ctx.slot;
  if (sk.budget?.gainPct) { budgetRefresh(c); if (c._stance !== bcfg(c)?.forms.broke) { c._budget = Math.min(c._budgetMax, c._budget + sk.budget.gainPct * c._budgetMax); bfx(sim, c, 'gain'); } }
  if (sk.budget?.endOverdraft) exitOverdraft(sim, c, sk.budget.restorePct, sk.budget.nonLethal ? sk.budget.hpCostPct : 0);
  if (sk.cvDrop) cvDrop(sim, c, sk.cvDrop.at === 'target' ? ctx.aimX : ctx.castOx, sk.cvDrop.at === 'target' ? ctx.aimY : ctx.castOy, sk.cvDrop.n);
  if (sk.cvCollect) liveCv(sim, c).filter((v) => Math.hypot(v.x - c.x, v.y - c.y) <= sk.cvCollect.radius).forEach((v, i) => {
    sim._timers.push([t + i * 60, () => { if (cvList(sim).includes(v) && sim._alive(c)) cvCollect(sim, c, v); }]);
  });
  if (sk.keepCd && c._flightUntil > 0) endFlight(sim, c, 'land');
  if (sk.type === 'stance') { sim._recalc(c, false); if (CHAMPIONS[c.champ]?.id === 'cloudy') c._hotMig = t + 3000; }
  if (CHAMPIONS[c.champ]?.id === 'arch' && !free && slot !== 'r') { // Pattern Reuse: -0.4 s on each OTHER non-R skill
    for (const s of ['q', 'w', 'e']) if (s !== slot) { const key = `cd${s.toUpperCase()}`; if ((c[key] || 0) > t) c[key] = Math.max(t, c[key] - 400); }
  }
}
/** A cast must be refused before anything is spent. '' = allowed. */
export function b2Deny(c, sk) {
  if (sk.budget?.endOverdraft && c._stance !== bcfg(c)?.forms.broke) return 'notOverdraft';
  return '';
}

// ───────────── bounce (Router) ─────────────
/** Active bounce config: a live `buff.bounce` (R) overrides the champion's `kit.bounce`. */
function bounceCfg(sim, c) {
  const base = kitOf(c).bounce; let over = null;
  for (const [tag, until] of Object.entries(c._buffs || {})) if (until > sim.t && c._bx?.[tag]?.bounce) over = c._bx[tag].bounce;
  return base || over ? { ...(base || {}), ...(over || {}) } : null;
}
function bounceChain(sim, src, first, raw, cfg, dmgType, meta = null) {
  const t = sim.t, seen = new Set([first.id]), hits = [];
  let prev = first;
  const fromChamp = !!first.champ || first.kind === 'dummy';
  for (let i = 0; i < Math.min(4, cfg.count || 0); i++) {
    let best = null, bk = Infinity;
    const consider = (e) => {
      if (seen.has(e.id) || !sim._alive(e) || e.team === src.team) return;
      if (e.kind === 'tower' || e.kind === 'core' || e.kind === 'obj' || e.kind === 'pet' || e.kind === 'ward' || R.EPICS[e.kind]) return;
      const isChamp = !!e.champ || e.kind === 'dummy';
      if (!isChamp && !R.MINIONS[e.kind] && e.campId === undefined) return;
      if (!fromChamp && isChamp) return; // a minion or monster chain never pokes through the wave onto champions
      if (e.champ && ((e._untargetUntil || 0) > t || (e._stasisUntil || 0) > t)) return;
      if (e.champ && sim._hiddenFrom(e, src.team)) return;
      const d = dist(e, prev) - sim._radius(e);
      if (d > cfg.range) return;
      const key = (fromChamp && !isChamp ? 2e6 : 0) + (e._marks?.scanned?.until > t ? 0 : 1e6) + d;
      if (key < bk) { best = e; bk = key; }
    };
    sim.state.champions.forEach(consider); sim.state.units.forEach(consider);
    if (!best) break;
    seen.add(best.id); hits.push(best);
    const w = src._hopFx; if (t - w.at >= 1000) { w.at = t; w.n = 0; }
    if (w.n < (K.BOUNCE_FX_PER_SEC ?? 12)) { w.n++; sim.emit('fx', { k: 'hop', sid: src.id, x0: rd(prev.x), y0: rd(prev.y), x1: rd(best.x), y1: rd(best.y), n: i + 1, color: CHAMPIONS[src.champ]?.color }); }
    sim._damage(best, raw * (cfg.mul?.[i] ?? 0), src, true, false, dmgType, meta || { kind: 'passive', slot: 'p' });
    prev = best;
  }
  return hits;
}
/** A projectile spec with `bounce` hit `e` (primary amount = already resolved damage). */
export function b2SkillBounce(sim, c, e, sk, amount, slot = 'q') {
  if (!sk.bounce || !e || e.kind === 'tower' || e.kind === 'core' || e.kind === 'obj' || R.EPICS[e.kind]) return;
  bounceChain(sim, c, e, amount, sk.bounce, skillDamageType(sk), { kind: 'skill', slot: sk._slot || slot });
}

// ───────────── basic attacks (Router bounce, Cloudy Hot Migration) ─────────────
/** Before the primary hit: Hot Migration's empowered attack. Returns { mul, edge, core } or null (consumed). */
export function b2Pre(sim, src, target) {
  if (!(src._hotMig > sim.t) || target.kind === 'tower' || target.kind === 'core') return null;
  src._hotMig = 0;
  return { mul: 1.4, edge: src._stance === 'edge', core: src._stance === 'core' };
}
/** After the primary hit landed (not blinded, not disarmed): slow / pierce of the empowered attack, then the bounce chain. */
export function b2Post(sim, src, target, raw, hm) {
  if (hm?.edge && target.champ) { target.slowUntil = Math.max(target.slowUntil || 0, sim.t + 1000); target.slowPct = Math.max(target.slowPct || 0, 20); }
  if (hm?.core) {
    const ux = target.x - src.x, uy = target.y - src.y, d = Math.hypot(ux, uy) || 1;
    let best = null, bd = Infinity;
    const pick = (e) => {
      if (e.id === target.id || !sim._alive(e) || e.team === src.team || e.kind === 'pet' || e.kind === 'obj' || R.EPICS[e.kind]) return;
      const px = e.x - src.x, py = e.y - src.y, along = (px * ux + py * uy) / d;
      if (along <= d || along > d + 450 || Math.abs(px * uy - py * ux) / d > 60 + sim._radius(e)) return;
      if (along < bd) { bd = along; best = e; }
    };
    sim.state.champions.forEach(pick); sim.state.units.forEach(pick);
    if (best) sim._damage(best, raw * 0.5, src, true, false, 'physical', { kind: 'passive', slot: 'p' });
  }
  const cfg = bounceCfg(sim, src);
  if (cfg && target.kind !== 'tower' && target.kind !== 'core' && target.kind !== 'obj' && !R.EPICS[target.kind]) bounceChain(sim, src, target, raw, cfg, 'physical', { kind: 'passive', slot: 'p' });
}

// ───────────── per-tick + tags ─────────────
export function b2Tick(sim, c, t, dt) {
  const k = kitOf(c);
  if (k.budget) {
    budgetRefresh(c);
    if (c._stance === k.budget.forms.broke) { if (t >= c._overdraftUntil) exitOverdraft(sim, c, k.budget.restorePct); }
    else if (t - c._budgetHitAt >= k.budget.regenDelayMs && c._budget < c._budgetMax) c._budget = Math.min(c._budgetMax, c._budget + k.budget.regenPctPerSec * c._budgetMax * dt);
  }
  if (c._flightUntil > 0) {
    if (sim._hardCc(c, t)) { sim.emit('fx', { k: 'ccBreak', id: c.id, type: 'flight', why: 'cancel' }); endFlight(sim, c, 'downed'); }
    else if (t >= c._flightUntil) endFlight(sim, c, 'expire');
  }
  if (c._rush) rushTick(sim, c, t);
  for (const v of [...cvList(sim)]) { // a CV is collected by its owner and destroyed by an enemy champion stepping on it (deny)
    if (dist(c, v) > (cvCfg(c)?.r ?? 50) + 30) { v.safe?.delete(c.id); continue; }
    if (v.safe?.has(c.id)) continue;
    if (v.owner === c.id) cvCollect(sim, c, v);
    else if (c.team !== v.team && cvCfg(sim.state.champions.get(v.owner) || {})?.deny) cvEnd(sim, v, 'deny', c.id);
  }
}
/** World-level upkeep (once per update): CV lifetime. */
export function b2World(sim, now) {
  if (!sim._cvs?.length) return;
  for (const v of [...sim._cvs]) if (now >= v.until) cvEnd(sim, v, 'expire');
}
/** `kit:` tags appended after the existing ones: budget, cv, charge. */
export function b2Tags(sim, c) {
  const out = [], k = kitOf(c);
  if (k.budget) { budgetRefresh(c); out.push(`kit:budget:${Math.round(bpct(c) / 5) * 5}`); }
  if (k.cv) out.push(`kit:cv:${liveCv(sim, c).length}`);
  if (c._rush || (c._chWind && c._windup === c._chWind)) out.push('kit:charge:1');
  return out;
}
