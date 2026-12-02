// EM (Engineering Manager): sticky action items, pep-talk rings, a review line, a conference ring.
const B = 0x4a7bd0, Y = 0xf5d442, W = 0xe8e8e8;
export default {
  q: { land(k, m, x, y) { k.hex(x, y, 50, Y, 0.5); k.sparks(x, y, Y, 5); } }, // Action Item
  w: { cast(k, m) { const p = k.me(m), R = m.r || 400; k.ring(p.x, p.y, R, 0x6fa8ff, 0.7); k.pings(p.x, p.y, R * 0.8, 0x6fa8ff, 2); } }, // Pep Talk
  e: { cast(k, m) { const p = k.me(m), a = k.ang(m), c = Math.cos(a), s = Math.sin(a), len = m.len || 520, w = m.w || 110; k.line(p.x, p.y, c, s, len, w, W, 0.3, 0.3); k.cross(p.x + c * len, p.y + s * len, 40, W, 0.5); } }, // Performance Review
  r: { cast(k, m) { const p = k.at(m); k.ring(p.x, p.y, m.r || 340, B, 0.9); k.hex(p.x, p.y, (m.r || 340) * 0.9, W, 0.7); } }, // Mandatory 1-on-1
};
