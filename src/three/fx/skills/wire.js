// Wire (UX Designer): wireframe grids, snapping guides, artboard frames.
const T = 0x35e0c0, W = 0xffffff;
export default {
  q: { land(k, m, x, y) { k.lattice(x, y, 70, T, W, 0.6); } }, // Sketch
  w: { cast(k, m) { const p = k.me(m); k.lattice(p.x, p.y, 110, 0x7ef0dc, W, 0.8); k.hex(p.x, p.y, 100, T, 0.8); } }, // Auto Layout
  e: { land(k, m, x, y) { const R = m.r || 160; k.hex(x, y, R, T, 0.9); k.lattice(x, y, R, T, 0x1b1b3a, 0.9); k.steam(x, y, R * 0.6, 0x9aa7b8, 6, 0.8); } }, // Lo-Fi Filter
  r: { land(k, m, x, y) { const R = m.r || 300; k.lattice(x, y, R, 0x2ad0b0, W, 1.0); k.hex(x, y, R, W, 0.8); k.ring(x, y, R, T, 0.7); k.ticks(x, y, R, W, 12, 0.8); } }, // Final Mockup
};
