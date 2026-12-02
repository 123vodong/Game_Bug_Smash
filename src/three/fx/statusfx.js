// 3D effects for the roster-expansion fx kinds (bleed, firewall hits, duel ring, grapple, ricochet, flight, ...).
// Cheap primitives only (kit.* = shared instanced shapes + particles); handle(m) returns true when the kind was consumed.
// Author: Duke Nguyen
export function createStatusFx({ pos, kit }) {
  const fin = Number.isFinite;
  const seg = (x0, y0, x1, y1, color, w = 16, dur = 0.25, alpha = 0.85) => {
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (d > 1) kit.line(x0, y0, (x1 - x0) / d, (y1 - y0) / d, d, w, color, dur, alpha);
  };
  const H = {
    bleed(m) { const p = pos(m.id); if (p && m.n > 0) kit.drops(p.x, p.y, 40, 0xd02a2a, 2 + m.n); },
    verdict(m) { if (fin(m.x, m.y)) { kit.flash(m.x, m.y, 120, 0xff5a5a, 0.4); kit.cross(m.x, m.y, 70, 0xff5a5a, 0.6); kit.drops(m.x, m.y, 70, 0xff5a5a, 6 + (m.n || 0) * 2); } },
    dashChain(m) { const p = pos(m.sid); if (p) kit.ring(p.x, p.y, 70 + 20 * (m.step || 1), 0x1fb5a8, 0.35); },
    growth(m) { const p = pos(m.sid); if (p) kit.chev(p.x, p.y, -1.57, 0x5fd35f, 2, 40, 36, 0.6); },
    track(m) { const p = pos(m.id); if (p) kit.pin(p.x, p.y, 0xff8a1f, 50); },
    crunchHit(m) { if (fin(m.x, m.y)) { kit.flash(m.x, m.y, 70, 0xffffff, 0.3); kit.shards(m.x, m.y, 0x9b6bff, 5, 50); } },
    objHit(m) { if (fin(m.x, m.y)) { kit.sparks(m.x, m.y, 0x9fb4d0, 6, 3); kit.ring(m.x, m.y, 40, 0x9fb4d0, 0.3); } },
    deny(m) { const p = pos(m.id); if (p) kit.cross(p.x, p.y, 50, 0x9aa7b8, 0.4); },
    budget(m) {
      const p = pos(m.id); if (!p) return;
      if (m.ev === 'break') { kit.hex(p.x, p.y, 120, 0xf4e04d, 0.6); kit.shards(p.x, p.y, 0xff5a5a, 6, 70); } else kit.ring(p.x, p.y, 90, m.ev === 'restore' ? 0x7ed957 : 0xf4e04d, 0.5);
    },
    rush(m) {
      if (m.phase === 'wind' && fin(m.x0, m.y0, m.x1, m.y1)) seg(m.x0, m.y0, m.x1, m.y1, m.color || 0xff5252, m.w || 150, 0.4, 0.22);
      else if (m.phase === 'go' && fin(m.x0, m.y0)) kit.chev(m.x0, m.y0, Math.atan2((m.y1 || 0) - m.y0, (m.x1 || 0) - m.x0), m.color || 0xff5252, 3, 80, 60, 0.4);
      else if (m.phase === 'land' && fin(m.x1, m.y1)) { kit.blot(m.x1, m.y1, 200, m.color || 0xff5252, 0.7); kit.rays(m.x1, m.y1, 180, m.color || 0xff5252); }
    },
    flight(m) { const p = pos(m.sid); if (p) { if (m.on) kit.steam(p.x, p.y, 80, 0xffffff, 8, 1.6); else kit.ring(p.x, p.y, 120, 0x8a6cff, 0.5); } },
    hop(m) { seg(m.x0, m.y0, m.x1, m.y1, m.color || 0x2ee6a6, 14, 0.2); },
    ricochetHop(m) { seg(m.x0, m.y0, m.x1, m.y1, m.color || 0xff4f8b, 16, 0.25); if (fin(m.x1, m.y1)) kit.sparks(m.x1, m.y1, 0xffffff, 4, 2.5); },
    ricochet(m) { const p = pos(m.sid); if (p) kit.ring(p.x, p.y, 90, m.color || 0xff4f8b, 0.5); },
    step(m) { seg(m.x0, m.y0, m.x1, m.y1, 0xff6b35, 10, 0.18, 0.6); },
    arena(m) { if (fin(m.x, m.y)) { kit.ring(m.x, m.y, m.r || 340, m.color || 0x4a7bd0, ((m.delay || 400) + (m.ms || 0)) / 1000, 0, 0.8); kit.ticks(m.x, m.y, m.r || 340, m.color || 0x4a7bd0, 16, 0.8); } },
    arenaPulse(m) { const p = pos(m.tid); if (p) kit.pings(p.x, p.y, 50, 0x4a7bd0, 2); },
    arenaEnd(m) { const p = pos(m.oid); if (p) kit.flash(p.x, p.y, 80, 0x4a7bd0, 0.3); },
    grapple(m) {
      if (fin(m.ax, m.ay) && fin(m.x0, m.y0)) { seg(m.x0, m.y0, m.ax, m.ay, 0xf2a900, 14, 0.5, 0.9); kit.pin(m.ax, m.ay, 0xf2a900, 50); if (fin(m.x1, m.y1)) seg(m.ax, m.ay, m.x1, m.y1, 0xf2a900, 10, 0.4, 0.6); }
      else if (fin(m.x0, m.y0, m.x1, m.y1)) seg(m.x0, m.y0, m.x1, m.y1, 0x4fc3f7, 14, 0.4, 0.9);
    },
    grappleMiss(m) { if (fin(m.x, m.y)) kit.sparks(m.x, m.y, 0xf2a900, 6); },
    ticketUse(m) {
      if (m.stage === 'go') seg(m.x0, m.y0, m.x1, m.y1, 0xffd23f, 14, 0.5, 0.8);
      else if (m.stage === 'wind') { const p = pos(m.id); if (p) kit.ring(p.x, p.y, 70, 0xffd23f, (m.ms || 700) / 1000); }
    },
    attach(m) { const p = pos(m.id); if (p) kit.ring(p.x, p.y, 80, 0xb39ddb, 0.6); },
    attachEnd(m) { const p = pos(m.id); if (p) kit.sparks(p.x, p.y, 0xd1c4e9, 6); },
  };
  return { handle(m) { const h = H[m.k]; if (!h) return false; try { h(m); } catch (_) { /* a status effect must never break fx */ } return true; } };
}
