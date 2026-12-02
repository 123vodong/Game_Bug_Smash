// Recruiter (Headhunter): pink phone rings, contract ropes, a hunt crosshair.
const P = 0xe0447c, Q = 0xff7eb6, Z = 0xff9ec7;
export default {
  q: { land(k, m, x, y) { k.ring(x, y, 50, P, 0.4); k.sparks(x, y, P, 5); } }, // Cold Call
  w: { land(k, m, x, y) { const R = m.r || 170; k.ring(x, y, R, Q, 0.9); k.spiral(x, y, R, Q, 12, true); } }, // Non-Compete Clause
  e: { land(k, m, x, y) { k.pin(x, y, Z, 60); k.chev(x, y, -1.57, Z, 2, 40, 40, 0.5); } }, // Poach
  r: { cast(k, m) { const p = k.at(m); k.cross(p.x, p.y, 70, P); k.rays(p.x, p.y, 120, P); k.sparks(p.x, p.y, 0xffffff, 8); } }, // Headhunted
};
