// Router (Network Engineer): green packets, radar pings, broadcast rings.
const G = 0x2ee6a6, Z = 0x7fffd4;
export default {
  q: { land(k, m, x, y) { k.ring(x, y, 40, G, 0.35); k.sparks(x, y, G, 5); } }, // Ping Burst
  w: { land(k, m, x, y) { const R = m.r || 220; k.pings(x, y, R, Z, 3); k.cross(x, y, 40, Z, 0.8); } }, // Port Scan
  e: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.chev(p.x, p.y, a, G, 3, 50, 40, 0.35); } }, // Reroute
  r: { cast(k, m) { const p = k.me(m); k.pings(p.x, p.y, 260, G, 4, 0.1); k.rays(p.x, p.y, 120, G); } }, // Broadcast Storm
};
