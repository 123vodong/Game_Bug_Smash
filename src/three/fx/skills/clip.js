// Clip (Content Creator): clapper flashes, ring light, film-strip hops, a red LIVE pulse.
const Y = 0xffd23f, O = 0xff6b35, R = 0xff2d2d;
export default {
  q: { land(k, m, x, y) { k.flash(x, y, 60, Y); k.shards(x, y, Y, 4, 40); } }, // Cold Open
  w: { cast(k, m) { const p = k.at(m); k.flash(p.x, p.y, 60, 0xffffff, 0.6); k.ring(p.x, p.y, 400, 0xffffff, 0.8); k.rays(p.x, p.y, 100, 0xffffff); } }, // Ring Light
  e: { cast(k, m) { const p = k.me(m); k.shards(p.x, p.y, O, 6, 60); k.ring(p.x, p.y, 70, O, 0.5); }, land(k, m, x, y) { k.ring(x, y, 70, O, 0.5); k.sparks(x, y, O, 6); } }, // Jump Cut
  r: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 170, R, 0.9); k.sparks(p.x, p.y, R, 12, 3); k.rays(p.x, p.y, 120, R); } }, // Go Live
};
