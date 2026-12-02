// Ticket (IT Helpdesk): cyan headset hooks, knowledge pages, a gold ticket slip, a red P1 siren.
const T = 0x4fc3f7, G = 0xffd23f, R = 0xff3b3b, B = 0xb2ebf2;
export default {
  q: { land(k, m, x, y) { k.pin(x, y, T, 60); k.ring(x, y, 50, T, 0.5); } }, // Escalate
  w: { cast(k, m) { const p = k.me(m), t = k.at(m), tx = t.x, ty = t.y, a = Math.atan2(ty - p.y, tx - p.x), L = Math.hypot(tx - p.x, ty - p.y); k.line(p.x, p.y, Math.cos(a), Math.sin(a), L, 30, B, 0.7, 0.35); k.ring(tx, ty, 40, B, 0.6); } }, // Knowledge Base
  e: { cast(k, m) { const p = k.me(m); k.pin(p.x, p.y, G, 70); k.pings(p.x, p.y, 90, G, 2); } }, // Raise Ticket
  r: { land(k, m, x, y) { const Rr = m.r || 330; k.ring(x, y, Rr, R, 0.9); k.ring(x, y, 110, R, 0.9); k.rays(x, y, Rr * 0.7, R); } }, // Major Incident
};
