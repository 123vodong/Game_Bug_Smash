// Growth (Growth Hacker): rising green arrows, tag crosshairs, a hockey-stick streak.
const G = 0x5fd35f, O = 0xff8a1f, L = 0x7ee07e, Y = 0xffb347;
export default {
  q: { land(k, m, x, y) { k.chev(x, y, -1.57, G, 3, 40, 45, 0.6); k.sparks(x, y, L, 6); } }, // Growth Loop
  w: { land(k, m, x, y) { k.pin(x, y, O, 60); k.cross(x, y, 40, O, 0.8); } }, // Track & Tag
  e: { cast(k, m) { const p = k.me(m), R = m.r || 260; k.ring(p.x, p.y, R * 0.4, G, 0.3); k.ring(p.x, p.y, R * 0.7, G, 0.4, 0.15); k.ring(p.x, p.y, R, G, 0.6, 0.3); k.pings(p.x, p.y, R, L, 3); } }, // Viral Burst
  r: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.chev(p.x, p.y, a, Y, 5, 90, 60, 0.5); }, land(k, m, x, y) { k.flash(x, y, 100, Y); k.rays(x, y, 120, Y); } }, // Hockey Stick
};
