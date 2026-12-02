// Mod (Moderator): red flag stakes, glass rule wall, a no-fly dome.
const S = 0x7a8aa0, R = 0xe04848, B = 0x9fb4d0;
export default {
  q: { land(k, m, x, y) { k.pin(x, y, R, 70); k.ring(x, y, 60, R, 0.6); } }, // Flag Post
  w: { cast(k, m) { const p = k.at(m); k.hex(p.x, p.y, 90, B, 0.8); k.ticks(p.x, p.y, 90, B, 8, 0.7); } }, // Rules of Engagement
  e: { land(k, m, x, y) { k.shards(x, y, 0x8892a6, 5, 50); k.ring(x, y, 70, 0x8892a6, 0.5); k.flash(x, y, 60, 0xffffff); } }, // Mute
  r: { land(k, m, x, y) { const Rr = m.r || 360; k.ring(x, y, Rr, R, 0.9); k.ticks(x, y, Rr, R, 16, 0.9); k.hex(x, y, Rr * 0.9, S, 0.9); } }, // Community Guidelines
};
