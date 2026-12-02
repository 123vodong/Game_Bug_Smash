// Aide (Executive Assistant): lilac envelopes, coffee-cup trails, planner pages, a cleared calendar wave.
const A = 0xb39ddb, E = 0xd1c4e9, C = 0xa1887f, W = 0xe1bee7;
export default {
  q: { land(k, m, x, y) { k.ring(x, y, 50, E, 0.5); k.sparks(x, y, E, 5); } }, // Out of Office Reply
  w: { cast(k, m) { const p = k.me(m), R = m.r || 500; k.ring(p.x, p.y, R, C, 0.7); k.steam(p.x, p.y, R * 0.6, 0xf5e6d3, 8); } }, // Coffee Run
  e: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 90, A, 0.9); k.spiral(p.x, p.y, 90, E, 10, true); } }, // Plus One
  r: { cast(k, m) { const p = k.me(m), R = m.r || 650; k.ring(p.x, p.y, R, W, 0.8); k.hex(p.x, p.y, R * 0.5, 0xffffff, 0.8); k.rays(p.x, p.y, R * 0.4, W); } }, // Clear Your Schedule
};
