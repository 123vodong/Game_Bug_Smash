// Indie (Game Dev): dusty tumble, red error bursts, achievement rings.
const P = 0x9b6bff, R = 0xff5a5a, M = 0x7cf7c8, G = 0xffd23f;
export default {
  q: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.chev(p.x, p.y, a + 3.14, P, 2, 50, 40, 0.4); k.steam(p.x, p.y, 40, 0xcfcfcf, 5, 0.8); } }, // Tumble
  w: { land(k, m, x, y) { k.shards(x, y, R, 6, 60); k.cross(x, y, 45, R, 0.5); } }, // Crash Report
  e: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 110, M, 0.6); k.sparks(p.x, p.y, M, 10, 3); } }, // Coffee Crunch
  r: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 160, G, 0.8); k.rays(p.x, p.y, 150, G); k.bits(p.x, p.y, 120, P, 6); } }, // Gold Master
};
