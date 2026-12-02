// Batch3Input: scene glue for batch 3 (Ticket useObj input, local prediction hints, Cabler / EM aim previews, toasts).
import { CHAMP_RADIUS } from '../../../shared/moba/map.js';
import { grappleRay } from './grappleGeo.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Live tickets of my team (fx-only objects tracked by Batch3Fx). */
export function allyTickets(scene) {
  const out = [], tk = scene.fx?.b3?.tickets;
  if (!tk) return out;
  const t = scene.time.now;
  for (const T of tk.values()) {
    const e = scene.fx.live.get(`obj:${T.oid}`);
    if (T.team === scene.myTeam && t < T.until && e && e.endT < 0) out.push(T);
  }
  return out;
}

/** Send `useObj` for a ticket (validated locally first, the server validates again). */
export function useTicket(scene, T) {
  const me = scene._me?.();
  if (!me || me.dead || scene._blocked?.()) return false;
  const kt = (k, d) => scene._kt(k, d);
  const pos = scene._pred || me, srv = scene._srvNow();
  if ((me.stunnedUntil || 0) > srv || scene._ccForced?.(me)) { scene.hud.toast(kt('kit.ticketFail', 'Cannot use the ticket right now'), '#ff8a8a'); return false; }
  if (dist(pos, T) > T.useRange + 40) { scene.hud.toast(kt('kit.ticketFail', 'Ticket is out of range'), '#ff8a8a'); return false; }
  const t = scene.time.now;
  if (t - (scene._tkAt || 0) < 250) return true;
  scene._tkAt = t;
  scene._send('useObj', { oid: T.oid });
  return true;
}

/** World click / tap on a ticket slip. True = consumed. */
export function pointer(scene, wp, right) {
  if (right) return false;
  for (const T of allyTickets(scene)) if (Math.hypot(wp.x - T.x, wp.y - 24 - T.y) <= Math.max(T.r, 44) + 24) return useTicket(scene, T) || true;
  return false;
}

/** Minimap click / tap on a ticket icon. */
export function minimap(scene, x, y) {
  const k = scene.hud?.mm?.k || 0.03, tol = 12 / k;
  for (const T of allyTickets(scene)) if (Math.hypot(x - T.x, y - T.y) <= tol) return useTicket(scene, T) || true;
  return false;
}

/** Called for every fx message before it is drawn: prediction hints for the local champion and toasts. */
export function onFx(scene, m) {
  const mine = !!scene.localId && (m.sid === scene.localId || m.id === scene.localId), now = scene.time.now;
  switch (m.k) {
    case 'grapple':
      if (m.sid === scene.localId) { scene._moveDest = null; scene._movePath = null; scene._dashUntil = now + Math.hypot((m.ax || 0) - (m.x0 || 0), (m.ay || 0) - (m.y0 || 0)) / 2.4 + (m.swingMs || 500) + 250; }
      break;
    case 'grappleMiss': if (m.sid === scene.localId) scene.hud.toast(scene._kt('kit.grappleMiss', 'No anchor in range'), '#ffb347'); break;
    case 'arenaEnd': { const A = scene.fx.b3.arenas.get(m.oid); if (m.why === 'whiff' && A && A.sid === scene.localId) scene.hud.toast(scene._kt('kit.arenaWhiff', 'Your target left the ring'), '#ffb347'); break; }
    case 'ticketUse':
      if (m.id !== scene.localId) break;
      if (m.stage === 'wind') { scene._moveDest = null; scene._movePath = null; }
      else if (m.stage === 'go') { scene._moveDest = null; scene._movePath = null; scene._dashUntil = now + (m.ms || 400) + 250; }
      else if (m.stage === 'cancel' || m.stage === 'closed') scene.hud.toast(scene._kt('kit.ticketFail', m.stage === 'closed' ? 'The ticket was closed' : 'Ticket use interrupted'), '#ff8a8a');
      break;
    case 'step': { // cosmetic local hop prediction, only while the prediction is within 20 px of the server (never a visible rubber band)
      if (!mine || !scene._pred) break;
      const me = scene._me?.(), nav = scene.world?.nav;
      if (!me || !nav?.moveSlide || Math.hypot(me.x - scene._pred.x, me.y - scene._pred.y) > 20) break;
      const q = nav.moveSlide(scene._pred.x, scene._pred.y, scene._pred.x + (m.x1 - m.x0), scene._pred.y + (m.y1 - m.y0), CHAMP_RADIUS);
      scene._pred.x = q.x; scene._pred.y = q.y;
      break;
    }
    default: break;
  }
}

/** Aim preview for `grapple` (cable ray to the first solid + landing marker) and `arena` (the duel ring around the midpoint). Returns true when drawn. */
export function aim(scene, g, sk, p, ux, uy, d, col, a) {
  if (sk.type === 'arena') {
    const ar = sk.arena, mx = p.x + ux * Math.min(d, sk.range) / 2, my = p.y + uy * Math.min(d, sk.range) / 2;
    g.lineStyle(3, col, 0.8 * a); scene._dashedCircle?.(g, mx, my, ar.r, col, a);
    g.fillStyle(col, 0.08 * a); g.fillCircle(mx, my, ar.r);
    return true;
  }
  const gr = sk.grapple;
  if (!gr) return false;
  if (gr.mode === 'champ') { g.lineStyle(3, col, 0.5 * a); g.lineBetween(p.x, p.y, p.x + ux * gr.range, p.y + uy * gr.range); return true; }
  const r = grappleRay(scene.world.nav, p.x, p.y, ux, uy, gr);
  g.lineStyle(4, col, 0.7 * a); g.lineBetween(p.x, p.y, r.ax, r.ay);
  if (!r.hit) { g.lineStyle(3, 0xff4a4a, 0.8 * a); g.strokeCircle(r.ax, r.ay, 16); return true; }
  g.fillStyle(0xffffff, 0.9 * a); g.fillCircle(r.ax, r.ay, 7);
  if (r.crossed) { g.lineStyle(3, col, 0.6 * a); scene._dashedLine?.(g, r.ax, r.ay, r.lx, r.ly, col, a, 8, 7); g.lineStyle(4, col, 0.95 * a); g.strokeCircle(r.lx, r.ly, 26); }
  else { g.lineStyle(5, 0xff8a3c, 0.95 * a); g.strokeCircle(r.ax, r.ay, 20); } // no free ground behind the wall: you stop at the anchor
  return true;
}
