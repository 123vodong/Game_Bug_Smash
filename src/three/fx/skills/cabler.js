// Cabler (Cable Tech): amber cable lines, zip ties, static sparks, a blue live wire.
const A = 0xf2a900, E = 0xffe14d, V = 0x4fc3f7;
export default {
  q: { cast(k, m) { const p = k.me(m); if (Number.isFinite(m.ax) && Number.isFinite(m.ay)) { const d = Math.hypot(m.ax - p.x, m.ay - p.y) || 1; k.line(p.x, p.y, (m.ax - p.x) / d, (m.ay - p.y) / d, d, 18, A, 0.5, 0.8); k.pin(m.ax, m.ay, A, 50); } else { k.sparks(p.x, p.y, A, 6); } } }, // Grapple Shot
  w: { land(k, m, x, y) { k.shards(x, y, 0xffffff, 6, 50); k.ring(x, y, 45, 0xffffff, 0.8); } }, // Zip Tie
  e: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 260, E, 0.5); k.sparks(p.x, p.y, E, 12, 3.5); } }, // Static Shock
  r: { cast(k, m) { const p = k.at(m); k.sparks(p.x, p.y, V, 14, 4); k.flash(p.x, p.y, 100, V); k.ring(p.x, p.y, 90, V, 0.6); } }, // Live Wire
};
