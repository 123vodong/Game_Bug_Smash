// Wire (UX Designer): wireframe grids, snapping guides, artboard frames.
const T = 0x35e0c0, W = 0xffffff;
export default {
  q: { land(k, m, x, y) { k.lattice(x, y, 70, T, W, 0.6); } }, // Sketch
  w: { land(k, m, x, y) { const a = Math.atan2((m.y2 ?? y) - y, (m.x2 ?? x) - x); k.line(x, y, Math.cos(a), Math.sin(a), 500, 40, T, 0.9, 0.35); k.chev(x, y, a, W, 2, 90, 40, 0.6); } }, // Auto Layout
  e: { land(k, m, x, y) { const R = m.r || 160; k.hex(x, y, R, T, 0.9); k.lattice(x, y, R, T, 0x1b1b3a, 0.9); k.steam(x, y, R * 0.6, 0x9aa7b8, 6, 0.8); } }, // Lo-Fi Filter
  r: { cast(k, m) { const p = k.at(m), a = Math.atan2((m.y2 ?? p.y) - p.y, (m.x2 ?? p.x) - p.x); k.line(p.x, p.y, Math.cos(a), Math.sin(a), m.len || 700, 300, 0x2ad0b0, 0.6, 0.25); }, land(k, m, x, y) { const R = m.r || 300; k.lattice(x, y, R, 0x2ad0b0, W, 1.0); k.hex(x, y, R, W, 0.8); k.ring(x, y, R, T, 0.7); k.ticks(x, y, R, W, 12, 0.8); } }, // Final Mockup
};
