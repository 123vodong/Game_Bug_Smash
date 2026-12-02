// Ledger (Accountant): green audit lines, gold coins, ledger seals.
const C = 0x2e7d5b, Y = 0xf4e04d, L = 0x7ed957;
export default {
  q: { cast(k, m) { const p = k.me(m), a = k.ang(m); k.line(p.x, p.y, Math.cos(a), Math.sin(a), m.len || 480, 130, C, 0.3, 0.25); k.chev(p.x, p.y, a, C, 3, 90, 55); } }, // Audit Trail
  w: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 110, Y, 0.7); k.spiral(p.x, p.y, 90, Y, 10, true); } }, // Quarterly Close
  e: { cast(k, m) { const p = k.me(m); k.ring(p.x, p.y, 250, L, 0.8, 0, 0.6); k.spiral(p.x, p.y, 200, Y, 14, false); } }, // Compound Interest
  r: { cast(k, m) { const p = k.at(m); k.hex(p.x, p.y, 80, Y, 0.9); k.pin(p.x, p.y, Y, 60); k.ticks(p.x, p.y, 70, C, 8, 0.8); } }, // Foreclosure
};
