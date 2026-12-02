// Ticket (IT Helpdesk): cyan headset hooks, knowledge pages, a gold ticket slip, a red P1 siren.
const T = 0x4fc3f7, G = 0xffd23f, R = 0xff3b3b, B = 0xb2ebf2;
export default {
  q: { land(k, m, x, y) { k.pin(x, y, T, 60); k.ring(x, y, 50, T, 0.5); } }, // Escalate
  w: { cast(k, m) { const p = k.me(m), Rr = m.r || 450; k.ring(p.x, p.y, Rr, B, 0.7); k.hex(p.x, p.y, Rr * 0.4, B, 0.7); } }, // Knowledge Base
  e: { cast(k, m) { const p = k.me(m); k.pin(p.x, p.y, G, 70); k.pings(p.x, p.y, 90, G, 2); } }, // Raise Ticket
  r: { land(k, m, x, y) { const Rr = m.r || 330; k.ring(x, y, Rr, R, 0.9); k.ring(x, y, 110, R, 0.9); k.rays(x, y, Rr * 0.7, R); } }, // Major Incident
};
