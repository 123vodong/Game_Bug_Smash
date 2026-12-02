// Viral (Social Media): flame takes, hashtag stamps, clickbait cones, a chain of share bubbles.
const V = 0xff4f8b, O = 0xff7a45, H = 0xff9ecb;
export default {
  q: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 40, O, 0.3); k.ring(p.x, p.y, 70, O, 0.45, 0.15); }, land(k, m, x, y) { k.blot(x, y, 45, O, 0.6); k.sparks(x, y, O, 6); k.pings(x, y, 60, O, 2); } }, // Hot Take
  w: { cast(k, m) { const p = k.at(m); k.pin(p.x, p.y, V, 60); k.ticks(p.x, p.y, 50, V, 4, 0.7); } }, // Hashtag
  e: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.chev(p.x, p.y, a, H, 3, 80, 60, 0.45); k.sparks(p.x + Math.cos(a) * 160, p.y + Math.sin(a) * 160, H, 6); } }, // Clickbait
  r: { cast(k, m) { const p = k.at(m); k.pings(p.x, p.y, 120, V, 4, 0.1); k.sparks(p.x, p.y, 0xffffff, 10); } }, // Going Viral
};
