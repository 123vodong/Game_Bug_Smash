// Cloudy (Cloud Engineer): cyan bolts, region rings, a sky beam.
const C = 0x3fc6ff, W = 0xbfe6ff;
export default {
  q: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.chev(p.x + Math.cos(a) * 60, p.y + Math.sin(a) * 60, a, C, 3, 60, 45, 0.35); k.sparks(p.x, p.y, C, 6); } }, // Autoscale Burst
  w: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 110, W, 0.7); k.steam(p.x, p.y, 70, 0xffffff, 8, 1.2); } }, // Switch Region
  e: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.steam(p.x, p.y, 50, 0xffffff, 6, 0.8); k.chev(p.x, p.y, a, W, 2, 50, 40, 0.35); } }, // Spot Instance
  r: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 150, C, 0.7); k.rays(p.x, p.y, 130, C); }, land(k, m, x, y) { k.rays(x, y, 160, C); k.ring(x, y, m.r || 140, C, 0.7); } }, // Load Spike / Orbital Strike
};
