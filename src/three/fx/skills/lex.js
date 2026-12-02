// Lex (Lawyer): gold paperwork slashes, gavel stamps, a red verdict crosshair.
const G = 0xd4af37, N = 0x1f3a6b, R = 0xff5a5a;
export default {
  q: { cast(k, m) { const p = k.me(m), a = k.ang(m), c = Math.cos(a), s = Math.sin(a); k.chev(p.x + c * 60, p.y + s * 60, a, G, 3, 70, 55); k.shards(p.x + c * 130, p.y + s * 130, 0xffffff, 5, 60); } }, // Cross-Examination
  w: { cast(k, m) { const p = k.me(m); k.hex(p.x, p.y, 130, G, 0.8); k.flash(p.x, p.y, 80, 0xffe08a); k.ring(p.x, p.y, 90, N, 0.6); } }, // Objection!
  e: { land(k, m, x, y) { k.pin(x, y, G, 70); k.ticks(x, y, 70, G, 6); } }, // Subpoena
  r: { cast(k, m) { const p = k.at(m); k.cross(p.x, p.y, 70, R); k.drops(p.x, p.y, 60, R, 8); k.rays(p.x, p.y, 110, 0xffffff); } }, // Closing Argument
};
