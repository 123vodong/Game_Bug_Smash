// Closer (Sales): teal lunge chevrons, coin streams, a golden handshake sigil.
const T = 0x1fb5a8, O = 0xffa94d, G = 0xffd23f;
export default {
  q: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.chev(p.x, p.y, a, T, 3, 60, 50, 0.35); k.sparks(p.x, p.y, T, 6, 2.5); }, land(k, m, x, y) { k.flash(x, y, 70, T); k.ring(x, y, 80, T, 0.4); } }, // Pitch, Follow-up, Close
  w: { cast(k, m) { const p = k.me(m); k.spiral(p.x, p.y, 100, O, 12, true); k.ring(p.x, p.y, 60, G, 0.5); k.chev(p.x, p.y, -1.57, O, 2, 50, 40, 0.5); } }, // Quota Pressure
  e: { cast(k, m) { const p = k.me(m), R = m.r || 250; k.ring(p.x, p.y, R, O, 0.55); k.shards(p.x, p.y, 0xffffff, 8, R * 0.6, 0.4); } }, // Counteroffer
  r: { cast(k, m) { const p = k.me(m), R = m.r || 300; k.ring(p.x, p.y, R, G, 0.6, 0.25); k.rays(p.x, p.y, 140, G); k.steam(p.x, p.y, 90, 0xff4f6f, 8, 1.6); } }, // Quota Season
};
