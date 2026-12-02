// Arch (Architect): stone blocks from above, event-bus chevrons, cloud puffs.
const A = 0x8a6cff, W = 0xe8e8ff, L = 0xb7a3ff;
export default {
  q: { land(k, m, x, y) { const R = m.r || 170; k.blot(x, y, R * 0.8, A, 0.9); k.hex(x, y, R, W, 0.8); k.shards(x, y, A, 6, R); } }, // Monolith Drop
  w: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.chev(p.x, p.y, a, L, 4, 100, 70, 0.5); } }, // Event Bus
  e: { cast(k, m) { const p = k.me(m); k.hex(p.x, p.y, 110, W, 0.8); k.ring(p.x, p.y, 90, A, 0.6); } }, // Circuit Breaker
  r: { cast(k, m) { const p = k.me(m); k.spiral(p.x, p.y, 130, W, 14, false, 0.9); k.steam(p.x, p.y, 90, 0xffffff, 10, 2); } }, // Cloud Migration
};
