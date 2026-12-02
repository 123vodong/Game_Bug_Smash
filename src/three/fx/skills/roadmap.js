// Roadmap (PM): sticky-note squares, blue stakeholder hexes, a red deadline lane.
const B = 0x3f8cff, Y = 0xfff1a8, R = 0xff5252;
export default {
  q: { land(k, m, x, y) { k.hex(x, y, 50, Y, 0.5); k.sparks(x, y, Y, 5); } }, // Sticky Note
  w: { cast(k, m) { const p = k.me(m); k.hex(p.x, p.y, 130, B, 0.9); k.ring(p.x, p.y, 100, B, 0.7); } }, // Stakeholder Shield
  e: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.chev(p.x, p.y, a, 0x6fa8ff, 3, 60, 45); } }, // Pivot
  r: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.line(p.x, p.y, Math.cos(a), Math.sin(a), m.len || 760, 150, R, 0.5, 0.25); k.chev(p.x, p.y, a, R, 4, 110, 70, 0.5); }, land(k, m, x, y) { k.blot(x, y, 230, R, 0.8); k.rays(x, y, 200, R); } }, // Hard Deadline
};
